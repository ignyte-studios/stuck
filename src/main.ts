import '@fontsource/saira-stencil-one/latin-400.css'
import '@fontsource/saira-semi-condensed/latin-500.css'
import '@fontsource/saira-semi-condensed/latin-700.css'
import './ui/app.css'
import { mount } from 'svelte'
import App from './ui/App.svelte'

mount(App, { target: document.getElementById('app')! })
