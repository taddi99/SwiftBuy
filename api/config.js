module.exports = (request, response) => {
  if(request.method !== 'GET' && request.method !== 'HEAD'){
    response.setHeader('Allow', 'GET, HEAD');
    response.statusCode = 405;
    return response.end('Method not allowed');
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let validUrl = false;

  try{
    validUrl = new URL(supabaseUrl).protocol === 'https:';
  }catch{
    validUrl = false;
  }

  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');

  if(!validUrl || !supabaseAnonKey){
    response.statusCode = 503;
    return response.end(request.method === 'HEAD'
      ? undefined
      : JSON.stringify({error:'Supabase public configuration is missing or invalid.'}));
  }

  response.statusCode = 200;
  return response.end(request.method === 'HEAD'
    ? undefined
    : JSON.stringify({supabaseUrl, supabaseAnonKey}));
};
