<template>
  <section class="calculator-app" :class="themeClass">
    <div class="calc-shell">
      <header class="calc-header">
        <span class="calc-title">CALCULATOR</span>
        <div class="calc-header-actions">
          <span class="calc-subtitle">iOS CLASSIC</span>
          <button class="calc-mini-btn" type="button" @click="toggleMiniMode">
            {{ props.miniMode ? '退出小窗' : '小窗模式' }}
          </button>
        </div>
      </header>

      <div class="calc-display" :title="displayValue">{{ displayValue }}</div>

      <div class="calc-science">
        <button
          class="key key-science"
          :class="{ 'mode-active': angleMode === 'DEG' }"
          type="button"
          @click="setAngleMode('DEG')"
        >
          DEG
        </button>
        <button class="key key-science" type="button" @click="applyTrig('sin')">sin</button>
        <button class="key key-science" type="button" @click="applyTrig('cos')">cos</button>
        <button class="key key-science" type="button" @click="applyTrig('tan')">tan</button>

        <button
          class="key key-science"
          :class="{ 'mode-active': angleMode === 'RAD' }"
          type="button"
          @click="setAngleMode('RAD')"
        >
          RAD
        </button>
        <button class="key key-science" type="button" @click="applySquare">x²</button>
        <button class="key key-science" type="button" @click="applySqrt">√x</button>
        <button class="key key-science" type="button" @click="applyReciprocal">1/x</button>

        <button class="key key-science" type="button" @click="setOperator('^')">xʸ</button>
        <button class="key key-science" type="button" @click="applyLn">ln</button>
        <button class="key key-science" type="button" @click="applyLog10">log</button>
        <button class="key key-science" type="button" @click="insertConstant(Math.PI)">π</button>
      </div>

      <div class="calc-keypad">
        <button
          class="key key-func"
          type="button"
          @click="clearAll"
        >
          AC
        </button>
        <button
          class="key key-func"
          type="button"
          @click="toggleSign"
        >
          +/-
        </button>
        <button
          class="key key-func"
          type="button"
          @click="applyPercent"
        >
          %
        </button>
        <button
          class="key key-op"
          :class="{ active: pendingOperator === '/' && waitingForOperand }"
          type="button"
          @click="setOperator('/')"
        >
          ÷
        </button>

        <button class="key key-digit" type="button" @click="appendDigit('7')">7</button>
        <button class="key key-digit" type="button" @click="appendDigit('8')">8</button>
        <button class="key key-digit" type="button" @click="appendDigit('9')">9</button>
        <button
          class="key key-op"
          :class="{ active: pendingOperator === '*' && waitingForOperand }"
          type="button"
          @click="setOperator('*')"
        >
          ×
        </button>

        <button class="key key-digit" type="button" @click="appendDigit('4')">4</button>
        <button class="key key-digit" type="button" @click="appendDigit('5')">5</button>
        <button class="key key-digit" type="button" @click="appendDigit('6')">6</button>
        <button
          class="key key-op"
          :class="{ active: pendingOperator === '-' && waitingForOperand }"
          type="button"
          @click="setOperator('-')"
        >
          -
        </button>

        <button class="key key-digit" type="button" @click="appendDigit('1')">1</button>
        <button class="key key-digit" type="button" @click="appendDigit('2')">2</button>
        <button class="key key-digit" type="button" @click="appendDigit('3')">3</button>
        <button
          class="key key-op"
          :class="{ active: pendingOperator === '+' && waitingForOperand }"
          type="button"
          @click="setOperator('+')"
        >
          +
        </button>

        <button class="key key-digit key-zero" type="button" @click="appendDigit('0')">0</button>
        <button class="key key-digit" type="button" @click="appendDecimal">.</button>
        <button class="key key-op" type="button" @click="evaluate">=</button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useTheme } from '../api/theme.js'

const props = defineProps({
  miniMode: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['toggle-mini-mode'])

const { theme } = useTheme()
const themeClass = computed(() => (theme.value === 'light' ? 'theme-light' : 'theme-dark'))

const toggleMiniMode = () => {
  emit('toggle-mini-mode')
}

const displayValue = ref('0')
const storedValue = ref(null)
const pendingOperator = ref(null)
const waitingForOperand = ref(false)
const angleMode = ref('DEG')

const formatNumber = (num) => {
  if (!Number.isFinite(num)) return 'Error'

  const fixed = Number.parseFloat(num.toFixed(10))
  const str = String(fixed)
  if (str.length <= 12) return str

  return fixed.toExponential(6)
}

const calculate = (left, right, operator) => {
  if (operator === '+') return left + right
  if (operator === '-') return left - right
  if (operator === '*') return left * right
  if (operator === '^') return Math.pow(left, right)
  if (operator === '/') {
    if (right === 0) return Number.NaN
    return left / right
  }
  return right
}

const readDisplayAsNumber = () => {
  if (displayValue.value === 'Error') {
    resetOnError()
    return null
  }

  const current = Number.parseFloat(displayValue.value)
  if (!Number.isFinite(current)) return null
  return current
}

const setError = () => {
  displayValue.value = 'Error'
  storedValue.value = null
  pendingOperator.value = null
  waitingForOperand.value = true
}

const applyUnary = (handler) => {
  const current = readDisplayAsNumber()
  if (current === null) return

  const result = handler(current)
  if (!Number.isFinite(result)) {
    setError()
    return
  }

  displayValue.value = formatNumber(result)
  waitingForOperand.value = false
}

const toRadians = (value) => {
  if (angleMode.value === 'RAD') return value
  return (value * Math.PI) / 180
}

const resetOnError = () => {
  displayValue.value = '0'
  storedValue.value = null
  pendingOperator.value = null
  waitingForOperand.value = false
}

const appendDigit = (digit) => {
  if (displayValue.value === 'Error') {
    resetOnError()
  }

  if (waitingForOperand.value) {
    displayValue.value = digit
    waitingForOperand.value = false
    return
  }

  displayValue.value = displayValue.value === '0' ? digit : `${displayValue.value}${digit}`
}

const appendDecimal = () => {
  if (displayValue.value === 'Error') {
    resetOnError()
  }

  if (waitingForOperand.value) {
    displayValue.value = '0.'
    waitingForOperand.value = false
    return
  }

  if (!displayValue.value.includes('.')) {
    displayValue.value = `${displayValue.value}.`
  }
}

const clearAll = () => {
  resetOnError()
}

const toggleSign = () => {
  if (displayValue.value === 'Error') {
    resetOnError()
    return
  }

  const current = Number.parseFloat(displayValue.value)
  if (!Number.isFinite(current) || current === 0) return
  displayValue.value = formatNumber(-current)
}

const applyPercent = () => {
  applyUnary((current) => current / 100)
}

const setAngleMode = (mode) => {
  angleMode.value = mode === 'RAD' ? 'RAD' : 'DEG'
}

const applyTrig = (type) => {
  applyUnary((current) => {
    const radians = toRadians(current)
    if (type === 'sin') return Math.sin(radians)
    if (type === 'cos') return Math.cos(radians)
    if (type === 'tan') {
      const cosine = Math.cos(radians)
      if (Math.abs(cosine) < 1e-12) return Number.NaN
      return Math.tan(radians)
    }
    return current
  })
}

const applySquare = () => {
  applyUnary((current) => current * current)
}

const applySqrt = () => {
  applyUnary((current) => (current < 0 ? Number.NaN : Math.sqrt(current)))
}

const applyReciprocal = () => {
  applyUnary((current) => (current === 0 ? Number.NaN : 1 / current))
}

const applyLn = () => {
  applyUnary((current) => (current <= 0 ? Number.NaN : Math.log(current)))
}

const applyLog10 = () => {
  applyUnary((current) => (current <= 0 ? Number.NaN : Math.log10(current)))
}

const insertConstant = (value) => {
  if (!Number.isFinite(value)) return
  displayValue.value = formatNumber(value)
  waitingForOperand.value = false
}

const setOperator = (nextOperator) => {
  if (displayValue.value === 'Error') {
    resetOnError()
    return
  }

  const input = Number.parseFloat(displayValue.value)
  if (!Number.isFinite(input)) return

  if (storedValue.value === null) {
    storedValue.value = input
  } else if (pendingOperator.value && !waitingForOperand.value) {
    const result = calculate(storedValue.value, input, pendingOperator.value)
    if (!Number.isFinite(result)) {
      displayValue.value = 'Error'
      storedValue.value = null
      pendingOperator.value = null
      waitingForOperand.value = true
      return
    }

    displayValue.value = formatNumber(result)
    storedValue.value = result
  }

  pendingOperator.value = nextOperator
  waitingForOperand.value = true
}

const evaluate = () => {
  if (!pendingOperator.value || storedValue.value === null) return
  if (displayValue.value === 'Error') {
    resetOnError()
    return
  }

  const input = Number.parseFloat(displayValue.value)
  if (!Number.isFinite(input)) return

  const result = calculate(storedValue.value, input, pendingOperator.value)
  if (!Number.isFinite(result)) {
    displayValue.value = 'Error'
    storedValue.value = null
    pendingOperator.value = null
    waitingForOperand.value = true
    return
  }

  displayValue.value = formatNumber(result)
  storedValue.value = null
  pendingOperator.value = null
  waitingForOperand.value = true
}
</script>

<style scoped>
.calculator-app {
  --calc-shell-bg: linear-gradient(165deg, #111218, #090a0e 60%, #12141d);
  --calc-shell-border: rgba(255, 255, 255, 0.08);
  --calc-shadow: rgba(0, 0, 0, 0.55);
  --calc-display-bg: linear-gradient(180deg, #08090d, #151923);
  --calc-display-color: #f6f8ff;
  --calc-digit-bg: #2e313a;
  --calc-digit-hover: #3a3f49;
  --calc-digit-color: #ffffff;
  --calc-func-bg: #5f6570;
  --calc-func-hover: #727a87;
  --calc-func-color: #ffffff;
  --calc-op-bg: #ff9f0a;
  --calc-op-hover: #ffb13b;
  --calc-op-color: #ffffff;
  --calc-op-active-bg: #ffffff;
  --calc-op-active-color: #ff9f0a;
  --calc-muted: rgba(215, 226, 245, 0.74);

  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  padding: 20px;
}

.calculator-app.theme-light {
  --calc-shell-bg: linear-gradient(165deg, #f5f7fc, #eceff7 55%, #e1e6f2);
  --calc-shell-border: rgba(17, 24, 39, 0.14);
  --calc-shadow: rgba(12, 27, 62, 0.22);
  --calc-display-bg: linear-gradient(180deg, #11141b, #202635);
  --calc-display-color: #f8fbff;
  --calc-digit-bg: #1f222b;
  --calc-digit-hover: #2a303c;
  --calc-digit-color: #ffffff;
  --calc-func-bg: #4f5662;
  --calc-func-hover: #636c79;
  --calc-func-color: #ffffff;
  --calc-op-bg: #ff9f0a;
  --calc-op-hover: #ffb13b;
  --calc-op-color: #ffffff;
  --calc-op-active-bg: #ffffff;
  --calc-op-active-color: #ff9f0a;
  --calc-muted: rgba(55, 65, 81, 0.8);
}

.calc-shell {
  width: min(360px, 100%);
  border-radius: 24px;
  padding: 16px;
  border: 1px solid var(--calc-shell-border);
  background: var(--calc-shell-bg);
  box-shadow: 0 22px 48px -18px var(--calc-shadow);
}

.calc-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.calc-header-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.calc-title {
  font-size: 12px;
  letter-spacing: 0.16em;
  color: var(--calc-muted);
  font-weight: 600;
}

.calc-subtitle {
  font-size: 10px;
  letter-spacing: 0.14em;
  color: var(--calc-muted);
}

.calc-mini-btn {
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 999px;
  min-height: 24px;
  padding: 0 10px;
  background: rgba(255, 255, 255, 0.08);
  color: var(--calc-display-color);
  font-size: 11px;
  letter-spacing: 0.02em;
  cursor: pointer;
  transition: filter 0.2s ease, background-color 0.2s ease;
}

.calc-mini-btn:hover {
  filter: brightness(1.08);
}

.calculator-app.theme-light .calc-mini-btn {
  border-color: rgba(15, 23, 42, 0.18);
  background: rgba(17, 24, 39, 0.1);
}

.calc-display {
  min-height: 92px;
  border-radius: 16px;
  background: var(--calc-display-bg);
  color: var(--calc-display-color);
  padding: 16px 14px;
  font-size: clamp(34px, 7vw, 46px);
  line-height: 1.1;
  text-align: right;
  font-weight: 500;
  display: flex;
  justify-content: flex-end;
  align-items: flex-end;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 12px;
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.calc-keypad {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.calc-science {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 10px;
}

.key {
  border: none;
  border-radius: 999px;
  min-height: 58px;
  font-size: 24px;
  font-weight: 500;
  cursor: pointer;
  transition: transform 0.12s ease, filter 0.2s ease, background-color 0.2s ease, color 0.2s ease;
  user-select: none;
}

.key:active {
  transform: scale(0.95);
}

.key-digit {
  background: var(--calc-digit-bg);
  color: var(--calc-digit-color);
}

.key-digit:hover {
  background: var(--calc-digit-hover);
}

.key-func {
  background: var(--calc-func-bg);
  color: var(--calc-func-color);
  font-size: 22px;
}

.key-func:hover {
  background: var(--calc-func-hover);
}

.key-op {
  background: var(--calc-op-bg);
  color: var(--calc-op-color);
}

.key-op:hover {
  background: var(--calc-op-hover);
}

.key-op.active {
  background: var(--calc-op-active-bg);
  color: var(--calc-op-active-color);
}

.key-science {
  min-height: 40px;
  border-radius: 12px;
  background: rgba(38, 42, 52, 0.92);
  color: #f2f5ff;
  font-size: 15px;
  font-weight: 600;
}

.calculator-app.theme-light .key-science {
  background: rgba(33, 37, 48, 0.94);
  color: #f6f8ff;
}

.key-science:hover {
  filter: brightness(1.1);
}

.key-science.mode-active {
  background: var(--calc-op-bg);
  color: var(--calc-op-color);
}

.key-zero {
  grid-column: span 2;
  text-align: left;
  padding-left: 24px;
}

@media (max-width: 640px) {
  .calculator-app {
    padding: 10px;
  }

  .calc-shell {
    width: min(340px, 100%);
    padding: 12px;
  }

  .key {
    min-height: 52px;
    font-size: 22px;
  }

  .key-science {
    min-height: 36px;
    font-size: 13px;
  }
}
</style>
