import { useCallback, useEffect, useRef, useState } from '../../../lib/teact/teact';
import { getActions, getGlobal } from '../../../global';

import type { BobrChessStats } from './bobrElo';
import type { GameState, Move, PieceType } from './chessEngine';
import type { Puzzle } from './puzzles';
import type { TacticalArrow } from './tacticalArrows';

import { selectCurrentMessageList } from '../../../global/selectors';
import buildClassName from '../../../util/buildClassName';
import {
  applyBobrBossWin,
  applyBobrHint,
  applyBobrPuzzleWin,
  buildBobrShareMessage,
  getBobrRank,
  loadBobrChessStats,
  resetBobrWinStreak,
  saveBobrChessStats,
} from './bobrElo';
import { BOSSES } from './bosses';
import {
  evaluatePosition,
  findBestMove,
  findKing,
  getGameStatus,
  getLegalMoves,
  isCheckmate,
  isInCheck,
  makeMove,
  parseFen,
  squareName,
  START_FEN,
} from './chessEngine';
import {
  advancePuzzle,
  getBrilliantTarget,
} from './puzzleLogic';
import {
  createLocalQueue,
  readSolvedIds,
  shuffle,
  writeSolvedIds,
} from './puzzleQueue';
import { PUZZLES } from './puzzles';
import { fetchRandomPuzzle } from './puzzleService';
import { getSquareFromPoint } from './tacticalArrows';

import useAppLayout from '../../../hooks/useAppLayout';

import Button from '../../ui/Button';
import Modal from '../../ui/Modal';
import ArrowOverlay from './ArrowOverlay';
import ChessPiece from './ChessPiece';

import styles from './BrilliantChessModal.module.scss';

export type OwnProps = {
  isOpen: boolean;
  onClose: NoneToVoidFunction;
};

type Overlay = 'none' | 'win' | 'bossWin' | 'bossLose' | 'bossDraw';
type Mode = 'puzzle' | 'boss';

const PIECE_NAMES: Record<PieceType, string> = {
  k: 'король', q: 'ферзь', r: 'ладья', b: 'слон', n: 'конь', p: 'пешка',
};
const SQUARES = Array.from({ length: 64 }, (_, index) => index);
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

const BrilliantChessModal = ({ isOpen, onClose }: OwnProps) => {
  const [mode, setMode] = useState<Mode>('puzzle');
  const [bossIndex, setBossIndex] = useState(0);
  const [solvedInRow, setSolvedInRow] = useState(0);
  const [initialBank] = useState(() => {
    const solved = readSolvedIds();
    let queue = createLocalQueue(PUZZLES, solved);
    if (!queue.length) {
      // A completely solved bank starts a fresh cycle instead of repeating
      // the same position forever.
      solved.clear();
      writeSolvedIds(solved);
      queue = shuffle(PUZZLES);
    }
    return { solved, queue, current: queue[0] || PUZZLES[0] };
  });
  const solvedIdsRef = useRef(initialBank.solved);
  const localQueueRef = useRef(initialBank.queue.filter((item) => item.id !== initialBank.current.id));
  const solvedInRowRef = useRef(0);
  const loadRequestRef = useRef(0);
  const loadedOnOpenRef = useRef(false);
  const showPuzzleRef = useRef<(nextPuzzle: Puzzle, text?: string) => void>();
  const [puzzle, setPuzzle] = useState<Puzzle>(initialBank.current);
  const [game, setGame] = useState<GameState>(() => parseFen(initialBank.current.fen));
  const [solutionPly, setSolutionPly] = useState(0);
  const [selected, setSelected] = useState<number>();
  const [lastMove, setLastMove] = useState<Move>();
  const [overlay, setOverlay] = useState<Overlay>('none');
  const [message, setMessage] = useState('Выберите фигуру и найдите мат.');
  const [chat, setChat] = useState('');
  const [moveCount, setMoveCount] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [arrows, setArrows] = useState<TacticalArrow[]>([]);
  const [arrowMode, setArrowMode] = useState(false);
  const [bossThinking, setBossThinking] = useState(false);
  const [videoAvailable, setVideoAvailable] = useState(true);
  const [videoSoundBlocked, setVideoSoundBlocked] = useState(false);
  const [stats, setStats] = useState<BobrChessStats>(() => loadBobrChessStats());
  const { isTouchScreen } = useAppLayout();
  const boardRef = useRef<HTMLDivElement>();
  const rightArrowStartRef = useRef<{ from: number; danger: boolean }>();
  const touchArrowStartRef = useRef<number>();
  const nextArrowIdRef = useRef(0);
  const audioContextRef = useRef<AudioContext>();
  const optionalAudioRef = useRef<HTMLAudioElement>();
  const victoryVideoRef = useRef<HTMLVideoElement>();
  const statsRef = useRef(stats);
  const puzzleHasErrorRef = useRef(false);
  const hintChargedRef = useRef(false);

  const boss = BOSSES[bossIndex % BOSSES.length];
  const isBoss = mode === 'boss';
  const selectedMoves = selected === undefined ? [] : getLegalMoves(game, selected);
  const legalTargets = new Set(selectedMoves.map((move) => move.to));
  const captureTargets = new Set(selectedMoves.filter((move) => move.captured).map((move) => (
    move.isEnPassant ? move.to + (game.turn === 'w' ? 8 : -8) : move.to
  )));
  const inCheck = isInCheck(game);
  const checkedKing = inCheck ? findKing(game, game.turn) : undefined;
  const evaluation = evaluatePosition(game);
  const flipBoard = !isBoss && puzzle.playerColor === 'black';
  const isTargetVisible = showHint || solutionPly > 0;
  const brilliantTarget = !isBoss && overlay === 'none' && isTargetVisible
    ? getBrilliantTarget(puzzle, game, solutionPly)
    : undefined;
  const taskLabel = puzzle.source === 'lichess'
    ? `Lichess · рейтинг ${puzzle.rating || '—'}`
    : `Локальная задача ${PUZZLES.findIndex((item) => item.id === puzzle.id) + 1} / ${PUZZLES.length}`;

  const updateSolvedInRow = (value: number) => {
    solvedInRowRef.current = value;
    setSolvedInRow(value);
  };

  const updateStats = useCallback((updater: (current: BobrChessStats) => BobrChessStats) => {
    const next = updater(statsRef.current);
    statsRef.current = next;
    setStats(next);
    saveBobrChessStats(next);
  }, []);

  useEffect(() => {
    saveBobrChessStats(statsRef.current);
  }, []);

  const addArrow = (from: number, to: number, danger = false) => {
    if (from === to) {
      return;
    }
    nextArrowIdRef.current += 1;
    const arrow: TacticalArrow = {
      id: nextArrowIdRef.current,
      from,
      to,
      danger,
    };
    setArrows((current) => [...current, arrow]);
  };

  const showPuzzle = (nextPuzzle: Puzzle, text?: string, preserveAttempt = false) => {
    if (!preserveAttempt) {
      puzzleHasErrorRef.current = false;
      hintChargedRef.current = false;
    }
    setPuzzle(nextPuzzle);
    setMode('puzzle');
    setGame(parseFen(nextPuzzle.fen));
    setSolutionPly(0);
    setSelected(undefined);
    setLastMove(undefined);
    setOverlay('none');
    setArrows([]);
    setArrowMode(false);
    rightArrowStartRef.current = undefined;
    touchArrowStartRef.current = undefined;
    const instruction = nextPuzzle.playerColor === 'black'
      ? 'Ход чёрных: найдите лучший ход!'
      : 'Ход белых: найдите лучший ход!';
    setMessage(text || `${taskLabelFor(nextPuzzle)}. ${instruction}`);
    setChat('');
    setMoveCount(0);
    setShowHint(false);
    setBossThinking(false);
    setVideoAvailable(true);
    setVideoSoundBlocked(false);
  };
  showPuzzleRef.current = showPuzzle;

  const taskLabelFor = (item: Puzzle) => {
    if (item.source === 'lichess') {
      return `Lichess · рейтинг ${item.rating || '—'}`;
    }
    const number = PUZZLES.findIndex((candidate) => candidate.id === item.id) + 1;
    return `Локальная задача ${number} / ${PUZZLES.length}`;
  };

  const takeLocalPuzzle = (excludedId?: string): Puzzle => {
    const solved = solvedIdsRef.current;
    let queue = localQueueRef.current.filter((item) => (
      item.id !== excludedId && !solved.has(item.id)
    ));
    if (!queue.length) {
      let unsolved = PUZZLES.filter((item) => !solved.has(item.id) && item.id !== excludedId);
      if (!unsolved.length) {
        solved.clear();
        writeSolvedIds(solved);
        unsolved = PUZZLES.filter((item) => item.id !== excludedId);
      }
      queue = shuffle(unsolved.length ? unsolved : PUZZLES);
    }
    const next = queue.shift() || PUZZLES[0];
    localQueueRef.current = queue;
    return next;
  };

  const loadNextPuzzle = useCallback(async () => {
    loadedOnOpenRef.current = true;
    const request = ++loadRequestRef.current;
    setArrows([]);
    setMessage('Загружаем тактическую задачу Lichess…');
    const next = await fetchRandomPuzzle(() => {
      if (request !== loadRequestRef.current) {
        return puzzle;
      }
      return takeLocalPuzzle(puzzle.id);
    });
    if (request === loadRequestRef.current) {
      showPuzzleRef.current?.(next);
    }
  }, [puzzle]);

  const startBoss = () => {
    loadRequestRef.current += 1;
    setMode('boss');
    setGame(parseFen(START_FEN));
    setSolutionPly(0);
    setSelected(undefined);
    setLastMove(undefined);
    setOverlay('none');
    setArrows([]);
    setArrowMode(false);
    rightArrowStartRef.current = undefined;
    touchArrowStartRef.current = undefined;
    setMessage(`${boss.name} принимает вызов. Вы играете белыми.`);
    setChat(boss.chat[0]);
    setMoveCount(0);
    setShowHint(false);
    setBossThinking(false);
    setVideoAvailable(true);
    setVideoSoundBlocked(false);
  };

  const markPuzzleSolved = (solvedPuzzle: Puzzle) => {
    if (solvedPuzzle.source === 'local') {
      solvedIdsRef.current.add(solvedPuzzle.id);
      writeSolvedIds(solvedIdsRef.current);
    }
    localQueueRef.current = localQueueRef.current.filter((item) => item.id !== solvedPuzzle.id);
    updateSolvedInRow(solvedInRowRef.current + 1);
    updateStats((current) => applyBobrPuzzleWin(current, !puzzleHasErrorRef.current));
  };

  const playWebAudioVictory = () => {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new AudioContext();
      }
      const context = audioContextRef.current;
      if (context.state === 'suspended') {
        void context.resume();
      }
      const master = context.createGain();
      master.gain.value = 0.24;
      master.connect(context.destination);
      const now = context.currentTime;
      [261.63, 329.63, 392, 523.25, 659.25, 783.99].forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const start = now + index * 0.045;
        oscillator.type = index % 2 === 0 ? 'triangle' : 'sine';
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.2, start + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
        oscillator.connect(gain);
        gain.connect(master);
        oscillator.start(start);
        oscillator.stop(start + 0.92);
      });

      optionalAudioRef.current?.pause();
    } catch {
      // Web Audio and optional media are enhancements, never board blockers.
    }
  };

  const playRookVictory = () => {
    let didFallback = false;
    const fallback = () => {
      if (didFallback) return;
      didFallback = true;
      playWebAudioVictory();
    };

    try {
      const audio = new Audio('/the-rook.mp3');
      optionalAudioRef.current = audio;
      audio.volume = 0.45;
      audio.onerror = fallback;
      void audio.play().catch(fallback);
    } catch {
      fallback();
    }
  };

  const playBossVictory = () => {
    optionalAudioRef.current?.pause();
  };

  useEffect(() => {
    if (!isOpen) {
      loadedOnOpenRef.current = false;
      loadRequestRef.current += 1;
      return;
    }
    if (loadedOnOpenRef.current || overlay !== 'none' || mode !== 'puzzle') {
      return;
    }
    loadedOnOpenRef.current = true;
    void loadNextPuzzle();
  }, [isOpen, loadNextPuzzle, overlay, mode]);

  useEffect(() => {
    if (!isOpen || mode !== 'boss' || game.turn !== 'b' || overlay !== 'none') {
      return undefined;
    }

    let cancelled = false;
    setBossThinking(true);
    const timer = window.setTimeout(() => {
      const result = findBestMove(game, boss.depth, {
        style: boss.style,
        noise: boss.noise,
        chaos: boss.chaos,
      });
      if (cancelled) {
        return;
      }
      setBossThinking(false);
      if (!result) {
        setMessage('У босса нет легальных ходов.');
        return;
      }
      const next = makeMove(game, result.move);
      const status = getGameStatus(next);
      const nextMoveNumber = moveCount + 1;
      setArrows([]);
      setGame(next);
      setLastMove(result.move);
      setMoveCount(nextMoveNumber);
      setChat(boss.chat[nextMoveNumber % boss.chat.length]);
      if (status === 'checkmate') {
        updateStats(resetBobrWinStreak);
        setOverlay('bossLose');
        setMessage(`${boss.name}: мат! Босс победил. Попробуйте ещё раз.`);
      } else if (status === 'stalemate') {
        updateStats(resetBobrWinStreak);
        setOverlay('bossDraw');
        setMessage('Пат — ничья. Попробуйте ещё раз.');
      } else {
        setMessage('Босс сделал ход. Ваш ход.');
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, mode, game, overlay, boss, moveCount, updateStats]);

  useEffect(() => {
    if (!isOpen || overlay !== 'bossWin') {
      victoryVideoRef.current?.pause();
      return;
    }

    setVideoSoundBlocked(false);
    const video = victoryVideoRef.current;
    if (!video) return;

    try {
      video.muted = false;
      video.currentTime = 0;
      const playback = video.play();
      void playback.catch(() => setVideoSoundBlocked(true));
    } catch {
      setVideoSoundBlocked(true);
    }
  }, [isOpen, overlay]);

  useEffect(() => () => {
    optionalAudioRef.current?.pause();
    void audioContextRef.current?.close();
  }, []);

  const handleSquareClick = (square: number) => {
    if (arrowMode && isTouchScreen) {
      return;
    }
    const clickedPiece = game.board[square];
    if (!clickedPiece) {
      setArrows([]);
    }
    if (overlay !== 'none' || bossThinking || (isBoss && game.turn !== 'w')) {
      return;
    }
    if (selected === square) {
      setSelected(undefined);
      setMessage('Выбор отменён.');
      return;
    }

    if (selected === undefined) {
      if (clickedPiece && clickedPiece.color === game.turn && getLegalMoves(game, square).length) {
        setSelected(square);
        setMessage(`Выбрана фигура на ${squareName(square)}.`);
      } else {
        setMessage('Сначала выберите свою фигуру с легальными ходами.');
      }
      return;
    }

    const moves = getLegalMoves(game, selected);
    const destinationMoves = moves.filter((candidate) => candidate.to === square);
    // There is no promotion picker. Boss games use a queen; puzzles automatically
    // choose a mating underpromotion when one exists.
    const move = (!isBoss
      ? destinationMoves.find((candidate) => isCheckmate(makeMove(game, candidate)))
      : undefined)
    || destinationMoves.find((candidate) => candidate.promotion === 'q')
    || destinationMoves[0];
    if (!move) {
      if (clickedPiece && clickedPiece.color === game.turn && getLegalMoves(game, square).length) {
        setSelected(square);
        setMessage(`Выбрана фигура на ${squareName(square)}.`);
      } else {
        setMessage('Этот ход не разрешён. Выберите подсвеченную клетку.');
      }
      return;
    }

    if (!isBoss) {
      const result = advancePuzzle(puzzle, game, solutionPly, move);
      if (result.status === 'wrong') {
        // A mistake restores the board but deliberately does not reset the
        // cumulative three-task boss progression.
        puzzleHasErrorRef.current = true;
        updateStats(resetBobrWinStreak);
        showPuzzle(puzzle, 'Не совсем. Позиция восстановлена — попробуйте ещё раз.', true);
        return;
      }
      setLastMove(result.lastMove);
      setSelected(undefined);
      setMoveCount(moveCount + 1);
      setGame(result.state);
      if (result.status === 'won') {
        markPuzzleSolved(puzzle);
        setSolutionPly(result.solutionPly);
        setOverlay('win');
        setMessage('!!BRILLIANT!!');
        playRookVictory();
      } else {
        setSolutionPly(result.solutionPly);
        setMessage(result.state.turn === 'w'
          ? 'Ход белых: найдите лучший ход!'
          : 'Ход чёрных: найдите лучший ход!');
      }
      return;
    }

    const next = makeMove(game, move);
    const nextMoveNumber = moveCount + 1;
    setArrows([]);
    setLastMove(move);
    setSelected(undefined);
    setMoveCount(nextMoveNumber);
    setGame(next);
    setChat(boss.chat[nextMoveNumber % boss.chat.length]);
    const status = getGameStatus(next);
    if (status === 'checkmate') {
      updateStats((current) => applyBobrBossWin(current, boss));
      setOverlay('bossWin');
      setMessage('!!BRILLIANT!! BOSS DEFEATED!!');
      playBossVictory();
    } else if (status === 'stalemate') {
      updateStats(resetBobrWinStreak);
      setOverlay('bossDraw');
      setMessage('Пат — ничья. Попробуйте ещё раз.');
    } else if (status === 'check') {
      setMessage('Шах! Босс отвечает…');
    } else {
      setMessage('Босс отвечает…');
    }
  };

  const handleNext = () => {
    if (overlay === 'win') {
      if (solvedInRowRef.current >= 3) {
        startBoss();
      } else {
        void loadNextPuzzle();
      }
      return;
    }
    if (overlay === 'bossWin') {
      setBossIndex((bossIndex + 1) % BOSSES.length);
      updateSolvedInRow(0);
      void loadNextPuzzle();
      return;
    }
    if (overlay === 'bossLose' || overlay === 'bossDraw') {
      startBoss();
    }
  };

  const getBoardSquare = (clientX: number, clientY: number) => {
    const board = boardRef.current;
    if (!board) {
      return undefined;
    }
    const rect = board.getBoundingClientRect();
    return getSquareFromPoint(clientX, clientY, rect, flipBoard);
  };

  const handleSquareMouseDown = (square: number, event: React.MouseEvent) => {
    if (event.button !== 2) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    rightArrowStartRef.current = { from: square, danger: event.shiftKey };
  };

  const handleSquareMouseUp = (square: number, event: React.MouseEvent) => {
    const start = rightArrowStartRef.current;
    if (!start) {
      return;
    }
    event.preventDefault();
    rightArrowStartRef.current = undefined;
    addArrow(start.from, square, start.danger || event.shiftKey);
  };

  const handleSquareContextMenu = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };

  const handleTouchStart = (event: React.TouchEvent) => {
    if (!arrowMode || !isTouchScreen) {
      return;
    }
    event.preventDefault();
    const touch = event.touches[0];
    touchArrowStartRef.current = touch
      ? getBoardSquare(touch.clientX, touch.clientY)
      : undefined;
  };

  const handleTouchEnd = (event: React.TouchEvent) => {
    if (!arrowMode || !isTouchScreen) {
      return;
    }
    event.preventDefault();
    const start = touchArrowStartRef.current;
    touchArrowStartRef.current = undefined;
    const touch = event.changedTouches[0];
    if (start === undefined || !touch) {
      return;
    }
    const end = getBoardSquare(touch.clientX, touch.clientY);
    if (end === undefined) {
      return;
    }
    if (start === end) {
      if (!game.board[end]) {
        setArrows([]);
      }
      return;
    }
    addArrow(start, end);
  };

  const nextLabel = overlay === 'win' && solvedInRow >= 3
    ? 'Босс-битва →'
    : overlay === 'win' || overlay === 'bossWin' ? 'Дальше →' : 'Попробовать снова';
  const puzzleStatus = inCheck
    ? `Шах! Ход ${game.turn === 'w' ? 'белых' : 'чёрных'}`
    : game.turn === 'w' ? 'Ход белых' : 'Ход чёрных: найдите лучший ход!';
  const bossStatus = inCheck
    ? `Шах! ${game.turn === 'w' ? 'Ваш ход' : 'Ход босса'}`
    : game.turn === 'w' ? 'Ваш ход' : 'Ход босса';
  const statusText = bossThinking ? 'Босс думает…' : isBoss ? bossStatus : puzzleStatus;

  const handleHint = () => {
    if (!showHint && !hintChargedRef.current) {
      hintChargedRef.current = true;
      updateStats(applyBobrHint);
    }
    setShowHint(!showHint);
  };

  const handleShare = () => {
    const currentMessageList = selectCurrentMessageList(getGlobal());
    const defeatedBosses = BOSSES
      .filter((item) => statsRef.current.defeatedBosses.includes(item.id))
      .map((item) => item.name);
    const text = buildBobrShareMessage(statsRef.current, defeatedBosses);
    getActions().openChatWithDraft({
      chatId: currentMessageList?.chatId,
      threadId: currentMessageList?.threadId,
      text: { text },
    });
    onClose();
  };

  const handleVideoError = () => {
    setVideoAvailable(false);
    setVideoSoundBlocked(false);
    playWebAudioVictory();
  };

  const handleEnableVideoSound = () => {
    const video = victoryVideoRef.current;
    if (!video) return;

    video.muted = false;
    try {
      video.currentTime = 0;
    } catch {
      // The video may not have metadata yet; play() can still start it.
    }
    try {
      const playback = video.play();
      void playback
        .then(() => setVideoSoundBlocked(false))
        .catch(() => setVideoSoundBlocked(true));
    } catch {
      setVideoSoundBlocked(true);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      className={styles.root}
      dialogClassName={styles.dialog}
      contentClassName={styles.content}
      header={(
        <div className={styles.header}>
          <div className={styles.headerTop}>
            <span className={styles.title}>!!BRILLIANT!!</span>
            <button type="button" className={styles.closeButton} aria-label="Закрыть" onClick={onClose}>
              ×
            </button>
          </div>
          <div className={styles.statsHeader}>
            <div className={styles.statsSummary}>
              <strong className={styles.statsRating}>
                BobrElo:
                {' '}
                {stats.elo}
              </strong>
              <span>{getBobrRank(stats.elo)}</span>
              <span>
                Win Streak:
                {' '}
                {stats.winStreak}
              </span>
            </div>
            <div className={styles.trophyShowcase} aria-label="Трофеи пяти боссов">
              {BOSSES.map((item) => {
                const isDefeated = stats.defeatedBosses.includes(item.id);
                return (
                  <span
                    key={item.id}
                    className={buildClassName(styles.trophy, isDefeated && styles.trophyDefeated)}
                    title={item.name}
                    aria-label={`${item.name}: ${isDefeated ? 'повержен' : 'не повержен'}`}
                  >
                    <span aria-hidden>{isDefeated ? '🏆' : '🔒'}</span>
                    <span>{item.badge}</span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}
    >
      <div className={styles.game}>
        <div className={styles.progressRow}>
          <span>{isBoss ? 'Босс-битва' : taskLabel}</span>
          <span>
            Задачи до босса:
            {' '}
            {solvedInRow}
            {' '}
            / 3
          </span>
        </div>

        {isBoss ? (
          <div className={styles.bossBar}>
            <span className={styles.bossBadge}>{boss.badge}</span>
            <div>
              <strong>{boss.name}</strong>
              <p className={styles.bossDescription}>{boss.description}</p>
            </div>
          </div>
        ) : (
          <div className={styles.puzzleBar}>
            <strong className={styles.puzzleTitle}>{puzzle.title}</strong>
            <span>{puzzle.motif}</span>
          </div>
        )}

        <div className={styles.boardFrame}>
          {isTouchScreen && (
            <div className={styles.boardTools}>
              <button
                type="button"
                className={buildClassName(styles.arrowModeButton, arrowMode && styles.arrowModeButtonActive)}
                aria-pressed={arrowMode}
                onClick={() => setArrowMode(!arrowMode)}
              >
                Стрелки ↗
              </button>
            </div>
          )}
          <div
            className={buildClassName(styles.board, arrowMode && isTouchScreen && styles.arrowModeBoard)}
            ref={boardRef}
            aria-label="Шахматная доска"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={() => {
              touchArrowStartRef.current = undefined;
            }}
            onMouseLeave={() => {
              rightArrowStartRef.current = undefined;
            }}
          >
            {SQUARES.map((displaySquare) => {
              const square = flipBoard ? 63 - displaySquare : displaySquare;
              const piece = game.board[square];
              const row = Math.floor(displaySquare / 8);
              const col = displaySquare % 8;
              const isCapture = captureTargets.has(square);
              const isEmptyLegalTarget = legalTargets.has(square) && !piece && !isCapture;
              const pieceLabel = piece
                ? `, ${piece.color === 'w' ? 'белая' : 'чёрная'} ${PIECE_NAMES[piece.type]}`
                : '';
              return (
                <div
                  key={square}
                  className={buildClassName(
                    styles.square,
                    (row + col) % 2 === 0 ? styles.lightSquare : styles.darkSquare,
                    selected === square && styles.selectedSquare,
                    isEmptyLegalTarget && styles.legalEmptySquare,
                    isCapture && styles.captureSquare,
                    lastMove && (lastMove.from === square || lastMove.to === square) && styles.lastMoveSquare,
                    checkedKing === square && styles.checkedSquare,
                  )}
                  role="button"
                  tabIndex={0}
                  aria-label={`${squareName(square)}${pieceLabel}`}
                  aria-pressed={selected === square}
                  onClick={(event) => {
                    if (event.button === 0) {
                      handleSquareClick(square);
                    }
                  }}
                  onMouseDown={(event) => handleSquareMouseDown(square, event)}
                  onMouseUp={(event) => handleSquareMouseUp(square, event)}
                  onContextMenu={handleSquareContextMenu}
                  onKeyDown={(event: React.KeyboardEvent) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      handleSquareClick(square);
                    }
                  }}
                >
                  {piece && <ChessPiece piece={piece} />}
                  {col === 0 && (
                    <span className={styles.rankCoordinate} aria-hidden="true">
                      {8 - Math.floor(square / 8)}
                    </span>
                  )}
                  {row === 7 && (
                    <span className={styles.fileCoordinate} aria-hidden="true">{FILES[square % 8]}</span>
                  )}
                  {brilliantTarget === square && (
                    <span className={styles.brilliantMarker} aria-hidden="true">!!</span>
                  )}
                </div>
              );
            })}
            <ArrowOverlay arrows={arrows} flipBoard={flipBoard} />
          </div>
        </div>

        <div className={styles.statusRow}>
          <span className={styles.status} aria-live="polite">{statusText}</span>
          {isBoss && (
            <span className={styles.evaluation}>
              Оценка (белые):
              {' '}
              {evaluation >= 0 ? '+' : ''}
              {(evaluation / 100).toFixed(2)}
            </span>
          )}
        </div>
        <p className={styles.message} aria-live="polite">{message}</p>

        {isBoss && (
          <div className={styles.chat} aria-live="polite">
            <span className={styles.chatName}>
              {boss.name}
              :
            </span>
            {' '}
            {chat || boss.chat[0]}
          </div>
        )}

        <div className={styles.controls}>
          {!isBoss && (
            <Button size="smaller" color="translucent" onClick={handleHint}>
              {showHint ? 'Скрыть подсказку' : 'Подсказка'}
            </Button>
          )}
          <Button
            size="smaller"
            color="translucent"
            onClick={isBoss ? startBoss : () => showPuzzle(puzzle)}
          >
            {isBoss ? 'Новая партия' : 'Пробовать снова'}
          </Button>
          {!isBoss && (
            <Button size="smaller" color="translucent" onClick={() => void loadNextPuzzle()}>
              Другая задача
            </Button>
          )}
          {overlay === 'none' && (
            <Button size="smaller" color="translucent" onClick={handleShare}>
              Похвастаться в чат
            </Button>
          )}
        </div>
        {showHint && !isBoss && <p className={styles.hint}>{puzzle.hint}</p>}
        <p className={styles.instructions}>
          {isBoss
            ? 'Вы — белые. Мат босса — победа.'
            : isTouchScreen
              ? 'Выберите фигуру и клетку назначения. Режим «Стрелки ↗» рисует стрелки свайпом.'
              : 'Выберите фигуру и клетку назначения. Правая кнопка мыши рисует стрелку, Shift — красная.'}
        </p>
      </div>

      {overlay !== 'none' && (
        <div className={styles.overlay} role="dialog" aria-label="Результат игры">
          <div className={styles.overlayCard}>
            <div className={styles.brilliantBanner}>!!BRILLIANT!!</div>
            <h3 className={styles.overlayTitle}>
              {overlay === 'bossWin'
                ? '!!BRILLIANT!! BOSS DEFEATED!!'
                : overlay === 'win' ? 'Задача решена!' : overlay === 'bossDraw' ? 'ПАТ — НИЧЬЯ' : 'БОСС ПОБЕДИЛ'}
            </h3>
            {(overlay === 'win' || overlay === 'bossWin') && (
              <>
                <div className={styles.memeQuotes}>
                  <p className={styles.memeQuote}>
                    <strong>Levi Rozman:</strong>
                    {' '}
                    “THE ROOOOOOK!”
                  </p>
                  <p className={styles.memeQuote}>
                    <strong>Magnus Carlsen:</strong>
                    {' '}
                    “Слишком легко...”
                  </p>
                </div>
                {overlay === 'bossWin' && videoAvailable && (
                  <div className={styles.victoryVideoWrapper}>
                    <video
                      ref={victoryVideoRef}
                      className={styles.victoryVideo}
                      src="/magnus-edit.mp4"
                      autoPlay
                      controls
                      playsInline
                      onError={handleVideoError}
                      onPlay={() => setVideoSoundBlocked(false)}
                    />
                    {videoSoundBlocked && (
                      <button
                        type="button"
                        className={styles.videoSoundButton}
                        onClick={handleEnableVideoSound}
                      >
                        🔊 Включить звук / Повторить
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
            <Button color="primary" onClick={handleNext} ariaLabel="Next">
              {nextLabel}
            </Button>
            <Button color="translucent" onClick={handleShare}>
              Похвастаться в чат
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};

export default BrilliantChessModal;
