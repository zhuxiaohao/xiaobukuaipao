// 数学视觉组件统一注册表：数学互动密卷与闯关乐园共用
import BraceEquationSVG from './BraceEquationSVG.vue'
import ClockSVG from './ClockSVG.vue'
import CounterSVG from './CounterSVG.vue'
import NumberBondSVG from './NumberBondSVG.vue'
import IsometricCubesSVG from './IsometricCubesSVG.vue'
import HundredGridSVG from './HundredGridSVG.vue'
import VerticalAlgoSVG from './VerticalAlgoSVG.vue'
import Geometry2DSVG from './Geometry2DSVG.vue'
import DataChartSVG from './DataChartSVG.vue'
import NumberLineSVG from './NumberLineSVG.vue'
import Solid3DSVG from './Solid3DSVG.vue'
import AbacusAndCoinSVG from './AbacusAndCoinSVG.vue'
import FractionVisualSVG from './FractionVisualSVG.vue'

// 参数化引擎视觉组件：统一接收 props-data
export const parametricVisualComponents = {
  HundredGridSVG,
  VerticalAlgoSVG,
  Geometry2DSVG,
  DataChartSVG,
  NumberLineSVG,
  Solid3DSVG,
  AbacusAndCoinSVG,
  FractionVisualSVG,
}

// 旧题库视觉组件：v-bind 展开 props
export const legacyVisualComponents = {
  BraceEquationSVG,
  ClockSVG,
  CounterSVG,
  NumberBondSVG,
  IsometricCubesSVG,
}
