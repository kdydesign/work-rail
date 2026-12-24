// This script runs inside a sandboxed, opaque-origin frame with no preload or network.
mermaid.initialize({
  startOnLoad:false, theme:'base', htmlLabels:false, securityLevel:'strict', suppressErrorRendering:true,
  maxTextSize:50000, maxEdges:500,
  flowchart:{htmlLabels:false,useMaxWidth:true},
  themeVariables:{
    darkMode:true,background:'#1c1f22',fontFamily:'system-ui, sans-serif',fontSize:'15px',
    primaryColor:'#20433f',primaryBorderColor:'#72c9bc',primaryTextColor:'#eff8f7',
    secondaryColor:'#304057',secondaryTextColor:'#dceaf7',secondaryBorderColor:'#a7c5e4',
    lineColor:'#a9b6bf',textColor:'#e1e7ec',edgeLabelBackground:'#272f35',
    tertiaryColor:'#352f46',tertiaryTextColor:'#f5e9ff',
  },
})
window.addEventListener('message',async function take(event) {
  if(event.source!==parent || typeof event.data!=='string')return
  window.removeEventListener('message',take)
  try {
    const result=await mermaid.render('diagram',event.data)
    const svg=new DOMParser().parseFromString(result.svg,'image/svg+xml').documentElement
    if (svg.localName!=='svg')throw Error()
    svg.querySelectorAll('a,foreignObject,script,animate,set,image,iframe,object,embed').forEach(el=>el.remove())
    const main=document.querySelector('main')
    if(location.hash==='#fit'){
      document.documentElement.classList.add('fit')
      svg.setAttribute('preserveAspectRatio','xMidYMid meet')
    }
    main.replaceChildren(document.importNode(svg,true))
    new ResizeObserver(()=>parent.postMessage({size:Math.ceil(main.getBoundingClientRect().height)+30},'*')).observe(main)
  } catch {
    parent.postMessage({bad:true},'*')
  }
})
parent.postMessage({ready:true},'*')
