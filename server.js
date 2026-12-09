const fs = require('fs');
const http = require('http');
const path = require('path');

const root = __dirname;
const port = Number(process.env.PORT || 8000);
const envPath = path.join(root, '.env.local');
const publicEnv = {};
const mimeTypes = {
  '.css':'text/css; charset=utf-8',
  '.html':'text/html; charset=utf-8',
  '.ico':'image/x-icon',
  '.jpeg':'image/jpeg',
  '.jpg':'image/jpeg',
  '.js':'text/javascript; charset=utf-8',
  '.json':'application/json; charset=utf-8',
  '.png':'image/png',
  '.svg':'image/svg+xml',
  '.webp':'image/webp',
  '.woff2':'font/woff2'
};

if(fs.existsSync(envPath)){
  const contents = fs.readFileSync(envPath, 'utf8');
  for(const line of contents.split(/\r?\n/)){
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if(!match) continue;
    let value = match[2].trim();
    if((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))){
      value = value.slice(1, -1);
    }
    if(match[1] === 'NEXT_PUBLIC_SUPABASE_URL') publicEnv.url = value;
    if(match[1] === 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') publicEnv.key = value;
  }
}

function getPublicSupabaseConfig(){
  if(!publicEnv.url || !publicEnv.key) return null;
  try{
    if(new URL(publicEnv.url).protocol !== 'https:') return null;
  }catch{
    return null;
  }
  return {supabaseUrl:publicEnv.url, supabaseAnonKey:publicEnv.key};
}

const server = http.createServer((request, response) => {
  let pathname;
  try{
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  }catch{
    response.writeHead(400);
    return response.end('Bad request');
  }

  if(request.method !== 'GET' && request.method !== 'HEAD'){
    response.writeHead(405, {'Allow':'GET, HEAD'});
    return response.end('Method not allowed');
  }

  if(pathname === '/api/config'){
    const config = getPublicSupabaseConfig();
    if(!config){
      response.writeHead(503, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'});
      return response.end(request.method === 'HEAD' ? undefined : JSON.stringify({error:'Supabase public configuration is missing or invalid.'}));
    }
    response.writeHead(200, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'});
    return response.end(request.method === 'HEAD' ? undefined : JSON.stringify(config));
  }

  if(pathname === '/health'){
    response.writeHead(200, {'Content-Type':'text/plain; charset=utf-8', 'Cache-Control':'no-store'});
    return response.end(request.method === 'HEAD' ? undefined : 'ok');
  }

  const orderRoute = pathname.match(/^\/orders\/([a-z0-9-]{1,80})$/i);
  const relativePath = pathname === '/' ? 'index.html'
    : pathname === '/invoice' || orderRoute ? 'invoice.html'
    : pathname.slice(1);
  const filePath = path.resolve(root, relativePath);
  const relative = path.relative(root, filePath);
  if(relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative) ||
     relative.split(path.sep).some(part => part.startsWith('.'))){
    response.writeHead(404);
    return response.end('Not found');
  }

  fs.readFile(filePath, (error, contents) => {
    if(error){
      response.writeHead(error.code === 'EACCES' ? 403 : 404);
      return response.end(error.code === 'EACCES' ? 'Forbidden' : 'Not found');
    }
    response.writeHead(200, {'Content-Type':mimeTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream'});
    response.end(request.method === 'HEAD' ? undefined : contents);
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`SwiftBuy running at http://127.0.0.1:${port}`);
  console.log(getPublicSupabaseConfig() ? 'Supabase public config loaded.' : 'Supabase public config unavailable.');
});
