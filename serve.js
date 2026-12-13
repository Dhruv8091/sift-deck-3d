const http=require('http'),fs=require('fs'),path=require('path');
const T={'.html':'text/html','.webp':'image/webp','.js':'text/javascript','.css':'text/css'};
http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html';const f=path.join(__dirname,u);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});r.end(d)})}).listen(5174);
