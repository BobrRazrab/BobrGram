import type { TacticalArrow } from './tacticalArrows';

import buildClassName from '../../../util/buildClassName';
import { getArrowGeometry } from './tacticalArrows';

import styles from './BrilliantChessModal.module.scss';

type Props = {
  arrows: TacticalArrow[];
  flipBoard: boolean;
};

const ArrowOverlay = ({ arrows, flipBoard }: Props) => (
  <div className={styles.arrowOverlay} aria-hidden="true">
    {arrows.map((arrow) => {
      const geometry = getArrowGeometry(arrow.from, arrow.to, flipBoard);
      if (!geometry) {
        return undefined;
      }
      const lineStyle = [
        `left:${geometry.fromX}%`,
        `top:${geometry.fromY}%`,
        `width:${geometry.length}%`,
        `transform:rotate(${geometry.angle}deg)`,
      ].join(';');
      const headStyle = [
        `left:${geometry.toX}%`,
        `top:${geometry.toY}%`,
        `transform:translate(-50%,-50%) rotate(${geometry.angle}deg)`,
      ].join(';');
      return (
        <div
          className={buildClassName(styles.arrowGroup, arrow.danger && styles.arrowDanger)}
          key={arrow.id}
        >
          <span
            className={styles.arrowLine}
            style={lineStyle}
          />
          <span
            className={styles.arrowHead}
            style={headStyle}
          />
        </div>
      );
    })}
  </div>
);

export default ArrowOverlay;
