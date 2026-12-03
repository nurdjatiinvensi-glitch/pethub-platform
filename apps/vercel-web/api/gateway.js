import {getApplication} from '../backend/dist/vercel-app.js';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const url=new URL(req.url,'https://pethub.local');const route=url.searchParams.get('path')||url.pathname.replace(/^\/api\//,'');
 if(route==='status')return res.status(200).json({service:'pethub-api',databaseConfigured:!!process.env.DATABASE_URL,sourceCommit:(process.env.VERCEL_GIT_COMMIT_SHA||'local').slice(0,7),feedcareEnabled:false});
 if(['catalog/items/upload-image','catalog/items/feedcare'].includes(route)||! /^(catalog\/(items|categories|subcategories)(\/|$)|admin\/(auth|users)(\/|$)|session-cart(\/|$)|health$)/.test(route))return res.status(404).json({message:'Endpoint tidak tersedia.'});
 if(!process.env.DATABASE_URL)return res.status(503).json({message:'Database belum dikonfigurasi.'});
 url.searchParams.delete('path');req.url='/'+route+(url.searchParams.size?'?'+url.searchParams.toString():'');
 try{const app=await getApplication();if(route==='health')return res.status(200).json({status:'ok',database:'connected'});return app.getHttpAdapter().getInstance()(req,res);}catch(error){console.error('API_INIT_FAILED',error?.code||error?.name);return res.status(503).json({message:'Layanan belum dapat terhubung ke database. Coba lagi sebentar.'});}
}
