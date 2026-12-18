import { fail } from './src/ui.js'
import { startup } from './src/database.js'
import './src/actions.js'
window.addEventListener('unhandledrejection', (e) => fail(e.reason))
startup()
