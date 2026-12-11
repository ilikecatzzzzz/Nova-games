const enc = new TextEncoder();
const cors = (origin, env) => ({
  "Access-Control-Allow-Origin": origin === (env.ALLOWED_ORIGIN || "https://sites.google.com") ? origin : "null",
  "Access-Control-Allow-Methods": "GET,PUT,DELETE,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Vary": "Origin"
});
function b64url(bytes){return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/g,"").replace(/\\+/g,"-").replace(/\\//g,"_");}
function unb64url(s){s=s.replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(s+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));}
async function sign(data,secret){const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return b64url(await crypto.subtle.sign("HMAC",key,enc.encode(data)));}
async function tokenFor(secret){const payload=b64url(enc.encode(JSON.stringify({sub:"nova-admin",exp:Date.now()+8*60*60*1000})));return payload+"."+await sign(payload,secret);}
async function authorized(req,env){const h=req.headers.get("Authorization")||"";const t=h.startsWith("Bearer ")?h.slice(7):"";const [p,s]=t.split(".");if(!p||!s)return false;const expected=await sign(p,env.SESSION_SECRET);if(s!==expected)return false;try{return JSON.parse(new TextDecoder().decode(unb64url(p))).exp>Date.now()}catch{return false}}
function response(data,status,origin,env){return new Response(JSON.stringify(data),{status,headers:{...cors(origin,env),"Content-Type":"application/json","Cache-Control":"no-store"}})}
export default {async fetch(req,env){
 const origin=req.headers.get("Origin")||"";
 if(req.method==="OPTIONS")return new Response(null,{headers:cors(origin,env)});
 const url=new URL(req.url),path=url.pathname;
 if(!env.NOVA_DATA)return response({error:"Storage binding is not configured."},503,origin,env);
 if(path==="/api/login"&&req.method==="POST"){
  if(!env.DEV_PASSWORD||!env.SESSION_SECRET)return response({error:"Server secrets are not configured."},503,origin,env);
  let body;try{body=await req.json()}catch{return response({error:"Invalid JSON."},400,origin,env)}
  if(typeof body.password!=="string"||body.password!==env.DEV_PASSWORD)return response({error:"Access denied."},401,origin,env);
  return response({token:await tokenFor(env.SESSION_SECRET),expiresIn:28800},200,origin,env);
 }
 if(!path.startsWith("/api/data"))return response({error:"Not found."},404,origin,env);
 if(!await authorized(req,env))return response({error:"Sign in required."},401,origin,env);
 const key=url.searchParams.get("key")||"";
 if(!/^[a-zA-Z0-9:_-]{1,120}$/.test(key))return response({error:"Invalid key."},400,origin,env);
 const storageKey="nova:"+key;
 if(req.method==="GET"){const value=await env.NOVA_DATA.get(storageKey);return response({key,value:value===null?null:JSON.parse(value)},200,origin,env)}
 if(req.method==="PUT"){
  const raw=await req.text();if(raw.length>16000)return response({error:"Value too large (16 KB max)."},413,origin,env);
  let body;try{body=JSON.parse(raw)}catch{return response({error:"Invalid JSON."},400,origin,env)}
  if(!Object.prototype.hasOwnProperty.call(body,"value"))return response({error:"Missing value."},400,origin,env);
  await env.NOVA_DATA.put(storageKey,JSON.stringify(body.value));return response({ok:true,key},200,origin,env)
 }
 if(req.method==="DELETE"){await env.NOVA_DATA.delete(storageKey);return response({ok:true,key},200,origin,env)}
 return response({error:"Method not allowed."},405,origin,env);
}};