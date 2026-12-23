// Read only the selected file. No bytes, extracted text or file names enter storage.
;(() => {
  'use strict'
  const MiB=1024*1024, maxText=500000, maxXML=8*MiB, maxPages=200
  const formats='Choose a PDF, DOCX, TXT or Markdown file.'
  class ReadError extends Error {}
  function fail(message){throw new ReadError(message)}
  function checkLength(n){
    if(n>maxText)fail('This contract exceeds 500,000 characters. Import a shorter excerpt.')
  }
  function decode(bytes){
    const encoding=bytes[0]===255&&bytes[1]===254?'utf-16le':
      bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8'
    return new TextDecoder(encoding,{fatal:true}).decode(bytes)
  }

  // Read only word/document.xml. Ignore macros, relationships, embedded files,
  // external resources and every other part of the Office package.
  function checksum(bytes){
    let crc=-1
    for(const byte of bytes){
      crc^=byte
      for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
    }
    return (crc^-1)>>>0
  }
  async function documentPart(bytes){
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
    const word=i=>view.getUint16(i,true), dword=i=>view.getUint32(i,true)
    const invalid=()=>fail('This DOCX file is damaged or incomplete. Save a new copy in Word.')
    if(dword(0)===0xe011cfd0)fail('This Word file may be encrypted or in the older DOC format. Save an unlocked DOCX copy.')
    let end=bytes.length-22
    const earliest=Math.max(0,end-65535)
    while(end>=earliest&&(dword(end)!==0x06054b50||end+22+word(end+20)!==bytes.length))end--
    if(end<earliest||word(end+4)||word(end+6)||word(end+8)!==word(end+10))invalid()
    const count=word(end+10), start=dword(end+16)
    if(count>4096)fail('This Word file has too many parts. Save a text-only copy.')
    if(start+dword(end+12)!==end)invalid()
    let part
    for(let i=0,p=start;i<count;i++){
      if(dword(p)!==0x02014b50)invalid()
      const nameLength=word(p+28), name=bytes.subarray(p+46,p+46+nameLength)
      const next=p+46+nameLength+word(p+30)+word(p+32)
      if(next>end)invalid()
      if(nameLength===17&&decode(name)==='word/document.xml'){
        if(part)invalid()
        const size=dword(p+24), packed=dword(p+20), method=word(p+10), local=dword(p+42)
        if(size>maxXML)fail('The Word document body exceeds 8 MB. Import a shorter excerpt.')
        if(word(p+8)&1)fail('This DOCX is encrypted. Choose an unlocked copy.')
        if(dword(local)!==0x04034b50||word(local+8)!==method||word(local+6)&1)invalid()
        const offset=local+30+word(local+26)+word(local+28)
        if(offset+packed>start||decode(bytes.subarray(local+30,local+30+word(local+26)))!=='word/document.xml')invalid()
        const data=bytes.subarray(offset,offset+packed)
        if(method===0)part=data
        else if(method===8){
          if(!window.DecompressionStream)fail('This browser cannot open DOCX files. Use a text copy.')
          const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
          part=new Uint8Array(size)
          let written=0
          for await(const chunk of stream){
            if(written+chunk.length>size)invalid()
            part.set(chunk,written)
            written+=chunk.length
          }
          if(written!==size)invalid()
        }else fail('This Word compression format is unsupported. Save a new DOCX copy.')
        if(part.length!==size||checksum(part)!==dword(p+16))invalid()
      }
      p=next
    }
    if(!part)invalid()
    return decode(part)
  }
  async function docx(bytes){
    const xml=await documentPart(bytes)
    if(/<!DOCTYPE|<!ENTITY/i.test(xml))fail('This Word document has unsupported XML. Save a text-only copy.')
    const doc=new DOMParser().parseFromString(xml,'application/xml')
    const ns=doc.documentElement.namespaceURI
    if(doc.documentElement.localName!=='document'||!['http://schemas.openxmlformats.org/wordprocessingml/2006/main',
      'http://purl.oclc.org/ooxml/wordprocessingml/main'].includes(ns))fail('The Word document body is invalid. Save a new DOCX copy.')
    const body=doc.getElementsByTagNameNS(ns,'body')[0]
    const walker=doc.createTreeWalker(body,NodeFilter.SHOW_ELEMENT,node=>
      node.namespaceURI===ns&&['del','moveFrom'].includes(node.localName)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT)
    let output=''
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      if(node.namespaceURI!==ns)continue
      if(node.localName==='t')output+=node.textContent
      else if(node.localName==='tab')output+='\t'
      else if(['p','br','cr'].includes(node.localName))output+='\n'
      checkLength(output.length)
    }
    return output
  }

  // A local classic script can load from both file:// and the preview server.
  // Only a PDF selection needs this dependency. Its worker runs from local bytes.
  let library
  function loadPDF(){
    if(!library)library=new Promise((resolve,reject)=>{
      const script=document.createElement('script')
      script.src=new URL('./contract-reader/pdf-reader.min.js',location.href).href
      script.onload=()=>resolve(window.pulsePdf)
      script.onerror=()=>{
        library=null
        reject(new ReadError('The local PDF reader is unavailable. Open the complete preview or paste the text.'))
      }
      document.head.append(script)
    })
    return library
  }
  async function pdf(bytes){
    if(!new TextDecoder().decode(bytes.subarray(0,1024)).includes('%PDF-'))fail('This file does not appear to be a PDF. '+formats)
    const lib=await loadPDF()
    const url=URL.createObjectURL(new Blob([lib.source],{type:'text/javascript'}))
    let port,worker,task,timer
    try{
      port=new Worker(url)
      worker=lib.PDFWorker.create({port})
      task=lib.getDocument({data:bytes,worker,useWorkerFetch:false,useWasm:false,
        enableXfa:false,disableFontFace:true,useSystemFonts:true,stopAtErrors:true,verbosity:0})
      async function extract(){
        const doc=await task.promise
        if(doc.numPages>maxPages)fail('This PDF exceeds 200 pages. Import a shorter excerpt.')
        let output=''
        for(let i=1;i<=doc.numPages;i++){
          const page=await doc.getPage(i)
          for await(const chunk of page.streamTextContent()){
            for(const item of chunk.items){
              if(typeof item.str!=='string')continue
              output+=item.str
              if(item.hasEOL)output+='\n'
              checkLength(output.length)
            }
          }
          output+='\n\n'
          page.cleanup()
        }
        return output
      }
      return await Promise.race([extract(),new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(new ReadError('This PDF took too long to read. Try a smaller excerpt.')),30000)
        port.onerror=()=>reject(new ReadError('The local PDF reader could not start. Paste the contract text.'))
      })])
    }catch(error){
      if(error.name==='PasswordException')fail('This PDF is password protected. Choose an unlocked copy.')
      throw error
    }finally{
      clearTimeout(timer)
      task?.destroy().catch(()=>{})
      worker?.destroy()
      port?.terminate()
      URL.revokeObjectURL(url)
    }
  }

  async function read(file){
    const type=file?.name?.split('.').pop().toLowerCase()
    if(!['pdf','docx','txt','md'].includes(type))fail(formats)
    if(!file.size)fail('This file is empty. Choose another copy.')
    if(file.size>10*MiB)fail('Choose a file no larger than 10 MB.')
    try{
      const bytes=new Uint8Array(await file.arrayBuffer())
      const text=type==='pdf'?await pdf(bytes):type==='docx'?await docx(bytes):decode(bytes)
      if(/[\x00-\x08\x0e-\x1f]/.test(text))fail('The file contains unreadable characters. Save a UTF-8 text copy.')
      const result=text.replace(/\r\n?/g,'\n').trim()
      if(!result)fail('No readable text was found. For a scan, use text recognition first or paste the text.')
      checkLength(result.length)
      return result
    }catch(error){
      if(error instanceof ReadError)throw error
      fail(type==='pdf'?'This PDF could not be read. Choose an unlocked text-based PDF.':
        type==='docx'?'This DOCX could not be read. Save an unlocked copy in Word.':
        'This text file could not be read. Save a UTF-8 copy.')
    }
  }
  window.contractReader={read}
})()
