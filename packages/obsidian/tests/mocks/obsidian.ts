export { parse as parseYaml, stringify as stringifyYaml } from 'yaml'

export const getLinkpath = (linkText: string): string => linkText.split('#')[0] ?? ''

export class TFile {}
export class TFolder {}
export class Notice {}
