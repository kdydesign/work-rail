export const widgetTitles = {
  today:'오늘의 일정', environment:'내 개발 환경', sharing:'PlanRail 상태', node:'Node 작업',
  post:'PostRail 즐겨찾기', device:'DeviceRail 즐겨찾기', capture:'영역 캡처', file:'FileRail 서버',
} as const

export type WidgetId = keyof typeof widgetTitles
export type WidgetSize = {width?:number; height?:number}
export const widgetOrder = Object.keys(widgetTitles) as WidgetId[]
export const layoutKey = 'workrail.home.layout.v1'
export interface HomeLayout {
  order:WidgetId[]
  hidden:WidgetId[]
  sizes:Partial<Record<WidgetId, WidgetSize>>
}

export function defaultLayout(): HomeLayout {
  return {order:[...widgetOrder], hidden:[], sizes:{}}
}

function ids(value: unknown): WidgetId[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter((id): id is WidgetId => typeof id === 'string' && Object.hasOwn(widgetTitles, id)))]
}

export function limitWidth(width: number) { return Math.min(100, Math.max(15, Math.round(width * 10) / 10)) }
export function limitHeight(height: number) { return Math.min(1800, Math.max(96, Math.round(height))) }

export function readLayout(): HomeLayout {
  try {
    const saved = JSON.parse(localStorage.getItem(layoutKey) ?? 'null')
    const order = ids(saved?.order)
    const fileIndex = order.indexOf('file')
    if (fileIndex !== -1 && !order.includes('capture')) order.splice(fileIndex, 0, 'capture')
    const sizes:HomeLayout['sizes'] = {}
    for (const id of widgetOrder) {
      const size = saved?.sizes?.[id]
      if (!size) continue
      const entry:WidgetSize = {}
      if (Number.isFinite(size.width)) entry.width = limitWidth(size.width)
      if (Number.isFinite(size.height)) entry.height = limitHeight(size.height)
      sizes[id] = entry
    }
    return {order:[...order, ...widgetOrder.filter(id => !order.includes(id))], hidden:ids(saved?.hidden), sizes}
  } catch { return defaultLayout() }
}

// Widths are stored as percentages and heights as CSS pixels, including pre-grid layouts.
export const homeColumns = 20
export const homeRowStep = 64
export const wideHome = 1160

interface WidgetBounds {
  columns: number; minColumns: number; maxColumns: number
  rows: number; minRows: number; maxRows: number
}

export const widgetBounds:Record<WidgetId, WidgetBounds> = {
  today:       {columns:13, minColumns:8, maxColumns:15, rows:4, minRows:3, maxRows:8},
  environment: {columns:7, minColumns:5, maxColumns:12, rows:4, minRows:3, maxRows:6},
  sharing:     {columns:4, minColumns:3, maxColumns:8, rows:4, minRows:3, maxRows:6},
  node:        {columns:4, minColumns:3, maxColumns:8, rows:4, minRows:3, maxRows:8},
  post:        {columns:5, minColumns:4, maxColumns:10, rows:4, minRows:3, maxRows:8},
  device:      {columns:7, minColumns:5, maxColumns:12, rows:4, minRows:3, maxRows:8},
  capture:     {columns:4, minColumns:4, maxColumns:8, rows:3, minRows:3, maxRows:5},
  file:        {columns:9, minColumns:6, maxColumns:16, rows:4, minRows:3, maxRows:10},
}

export function widgetColumns(id:WidgetId, size?:WidgetSize) {
  return size?.width === undefined ? widgetBounds[id].columns : size.width * homeColumns / 100
}

// An old, non-aligned dimension goes to the next grid line in the requested direction.
// Moving back to the gesture origin restores its exact original value.
function advance(value:number, steps:number, min:number, max:number) {
  // Legacy layouts may already exceed a new limit. Do not reverse the user's input.
  if ((steps > 0 && value >= max) || (steps < 0 && value <= min)) return value
  const start = steps > 0 ? Math.floor(value) : Math.ceil(value)
  return Math.max(min, Math.min(max, start + steps))
}

export function resizeWidget(id:WidgetId, size:WidgetSize | undefined, height:number, dx:number, dy:number): WidgetSize {
  const bounds = widgetBounds[id]
  const next = {...size}
  if (dx) {
    const original = widgetColumns(id,size)
    const columns = advance(original,dx,bounds.minColumns,bounds.maxColumns)
    if (columns !== original) next.width = columns * 100 / homeColumns
  }
  if (dy) {
    const pixels = advance(height / homeRowStep,dy,bounds.minRows,bounds.maxRows) * homeRowStep
    if (pixels !== height) next.height = pixels
  }
  return next
}
