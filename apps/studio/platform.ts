// Browsers can also open this build from a source checkout.
export const isMac = !!window.vmDesktop || /Mac/.test(navigator.platform)
export const modKey = isMac ? '⌘' : 'Ctrl'
export const cliCommand = window.vmDesktop?.cli || (isMac ? 'node packages/cli/index.mjs' : 'vibemotion.cmd')
export const showKeys = (label:string) => isMac ? label.replaceAll('Ctrl',modKey).replaceAll('Alt','Option') : label
