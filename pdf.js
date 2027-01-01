import { inflateSync } from 'node:zlib';

// A limited fallback for simple text-layer PDFs when PDF.js is unavailable.
// Complex fonts, encrypted files and scanned pages require PDF.js or OCR.
function literal(s) {
  return s.replace(/\\([0-7]{1,3}|\r\n|[\s\S])/g, (_, c) => {
    if (/^[0-7]/.test(c)) return String.fromCharCode(parseInt(c, 8));
    return ({n:'\n',r:'\r',t:'\t',b:'\b',f:'\f','\n':'','\r':'','\r\n':''})[c] ?? c;
  });
}
export function simplePdf(bytes) {
  const raw=bytes.toString('latin1');
  if (!raw.startsWith('%PDF-') || /\/Encrypt\b/.test(raw)) throw Error('Unsupported PDF');
  const streams=[];
  const re=/stream\r?\n([\s\S]*?)\r?\n?endstream/g;
  for (const m of raw.matchAll(re)) {
    const dict=raw.slice(Math.max(0,m.index-500),m.index);
    let b=Buffer.from(m[1],'latin1');
    if (/\/FlateDecode\b/.test(dict)) {
      try { b=inflateSync(b,{maxOutputLength:8000000}); } catch { continue; }
    } else if (/\/Filter\b/.test(dict)) continue;
    streams.push(b.toString('latin1'));
  }
  const out=[];
  for (const stream of streams) for (const block of stream.matchAll(/\bBT\b([\s\S]*?)\bET\b/g)) {
    // Text-showing operands in common Tj and TJ instructions.
    const ops=block[1].matchAll(/(\((?:\\[\s\S]|[^\\()])*\)|<[\da-fA-F\s]+>|\[(?:\\[\s\S]|[^\]])*\])\s*(?:Tj|TJ|'|")/g);
    for (const op of ops) {
      const parts=op[1].matchAll(/\((?:\\[\s\S]|[^\\()])*\)|<[\da-fA-F\s]+>/g);
      let line='';
      for (const part of parts) {
        const v=part[0];
        if (v[0]==='(') line+=literal(v.slice(1,-1));
        else {
          const b=Buffer.from(v.slice(1,-1).replace(/\s/g,''),'hex');
          line+=b[0]===254&&b[1]===255 ? Buffer.from(b.subarray(2)).swap16().toString('utf16le') : b.toString('latin1');
        }
      }
      if(line.trim()) out.push(line);
    }
  }
  return out.join('\n');
}
export async function extractPdf(bytes) {
  let pdfjs;
  try { pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs'); }
  catch(e) {
    if(e.code==='ERR_MODULE_NOT_FOUND') return simplePdf(bytes);
    throw e;
  }
  const pdf=await pdfjs.getDocument({data:new Uint8Array(bytes),useSystemFonts:true}).promise;
  const pages=[];
  try {
    for(let i=1;i<=Math.min(pdf.numPages,150);i++){
      const page=await pdf.getPage(i), text=await page.getTextContent();
      pages.push(text.items.map(x=>x.str||'').join(' '));
    }
  } finally { await pdf.destroy(); }
  return pages.join('\n');
}
