import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import type {Plugin} from 'vite'

// A standalone immutable page works under file:// without CORS exceptions, eval or remote assets.
export function offlineDiagram(): Plugin {
  const page='docrail-diagram.html'
  const files=['node_modules/mermaid/dist/mermaid.min.js','src/renderer/docrail/diagram.js']
  function html() {
    const code=files.map(f=>readFileSync(f,'utf8')).join('\n;\n').replaceAll('\r\n','\n').replace(/<\/script/ig,'<\\/script')
    const digest=createHash('sha256').update(code).digest('base64')
    return `<!doctype html><meta charset="UTF-8">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${digest}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
      <style>html,body{color-scheme:dark;background-color:#1d2124}body{margin:0;padding:12px;color:#eff8f7;background-image:radial-gradient(#8f9aa921 .8px,transparent 1px);background-size:15px 15px}.node rect{rx:9px}svg .edgeLabel rect{fill:#1d2124!important;opacity:1!important}main{text-align:center}svg{max-width:100%;height:auto}</style>
      <style>
        main>svg{max-height:1550px}
        html.fit,.fit body,.fit main{box-sizing:border-box;width:100%;height:100%;overflow:hidden}
        .fit body{padding:20px}
        .fit main>svg{display:block;width:100%!important;height:100%!important;max-width:none!important;max-height:none}
      </style>
      <main></main><script>${code}</script>`
  }
  return {
    name:'docrail-offline-diagrams',
    configureServer(server) {
      server.middlewares.use('/'+page,(_req,res)=>{
        res.setHeader('Content-Type','text/html; charset=utf-8')
        res.end(html())
      })
    },
    generateBundle() {
      for(const file of files)this.addWatchFile(file)
      this.emitFile({type:'asset',fileName:page,source:html()})
    },
  }
}
