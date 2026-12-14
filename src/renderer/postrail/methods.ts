import {postRailMethods, type PrMethod} from '../../shared/postrail'

const colors: Record<PrMethod, string> = {
  GET: 'var(--workrail-status-green)',
  POST: '#eac191',
  PUT: 'var(--accent)',
  DELETE: 'var(--workrail-status-error)',
}

export const methodOptions = postRailMethods.map(value => ({value, label:value, textColor:colors[value]}))
