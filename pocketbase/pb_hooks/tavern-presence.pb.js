// Server-to-server only: people counts do not come from a member's browser.
cronAdd('guilda_tavern_presence','* * * * *',()=>{
 const base=$os.getenv('TAVERNA_INTERNAL_URL'),key=$os.getenv('TAVERNA_SECRET');
 if(!base||key.length<32)return;
 try{
  const result=$http.send({url:base.replace(/\/$/,'')+'/presence',method:'GET',headers:{'X-Tavern-Key':key},timeout:5});
  if(result.statusCode!==200)return;
  const count=result.json&&result.json.count;
  const created=require(__hooks+'/lib/tavern-presence.js').generate($app,count);
  const secret=$os.getenv('PUSH_DISPATCH_SECRET'),url=$os.getenv('PUSH_DISPATCH_URL');
  if(created&&secret.length>=32&&url)$http.send({url,method:'POST',headers:{'X-Guild-Dispatch':secret},timeout:50});
 }catch(_){$app.logger().warn('Presença da Taverna temporariamente indisponível; nenhum aviso enviado.');}
});
