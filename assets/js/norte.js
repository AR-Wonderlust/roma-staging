'use strict';
(function(){
  const cfg=window.ROMA_NORTE_CONFIG||{};
  const endpoint=String(cfg.voiceEndpoint||'').trim();
  const panel=document.querySelector('#romai-panel');
  const launcher=document.querySelector('#romai-launcher');
  const close=document.querySelector('#romai-close');
  const record=document.querySelector('#romai-record');
  const status=document.querySelector('#romai-status');
  if(!panel||!launcher||!record)return;
  let recorder=null,stream=null,chunks=[],pressing=false,recording=false,stopTimer=null;
  const sessionId=sessionStorage.getItem('romai-norte-session')||(crypto.randomUUID?crypto.randomUUID():String(Date.now()));
  sessionStorage.setItem('romai-norte-session',sessionId);
  function setStatus(value){status.textContent=value||''}
  function mime(){return ['audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus','audio/ogg'].find(type=>window.MediaRecorder&&MediaRecorder.isTypeSupported(type))||''}
  function stopTracks(){if(stream)stream.getTracks().forEach(track=>track.stop());stream=null}
  function reset(){recording=false;record.classList.remove('is-recording');record.setAttribute('aria-pressed','false');record.innerHTML='<span>🎙️</span> Mantener presionado para hablar'}
  function open(){panel.hidden=false;launcher.setAttribute('aria-expanded','true')}
  function shut(){panel.hidden=true;launcher.setAttribute('aria-expanded','false');if(recording)stopRecording()}
  async function startRecording(event){event&&event.preventDefault();if(recording)return;if(!endpoint){setStatus('La voz web se está preparando. Por ahora podés continuar por WhatsApp.');return}if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){setStatus('Este navegador no permite grabar audio.');return}try{stream=await navigator.mediaDevices.getUserMedia({audio:true});if(!pressing){stopTracks();return}const type=mime();recorder=new MediaRecorder(stream,type?{mimeType:type}:undefined);chunks=[];recorder.addEventListener('dataavailable',item=>{if(item.data.size)chunks.push(item.data)});recorder.addEventListener('stop',sendRecording,{once:true});recorder.start();recording=true;record.classList.add('is-recording');record.setAttribute('aria-pressed','true');record.innerHTML='<span>⏺</span> Soltá para enviar';setStatus('Grabando…');stopTimer=setTimeout(stopRecording,30000)}catch{stopTracks();reset();setStatus('No se pudo acceder al micrófono. Revisá el permiso del navegador.')}}
  function stopRecording(event){event&&event.preventDefault();pressing=false;clearTimeout(stopTimer);if(!recorder||recorder.state==='inactive')return;recorder.stop();recorder=null;reset();setStatus('Procesando tu consulta…')}
  async function sendRecording(){const blob=new Blob(chunks,{type:mime()||'audio/webm'});stopTracks();if(!blob.size){setStatus('No se detectó audio. Intentá nuevamente.');return}const form=new FormData();form.append('audio',blob,'romai-norte-'+Date.now()+'.webm');form.append('source','web_ar_wonderlust_staging');form.append('session_id',sessionId);try{const response=await fetch(endpoint,{method:'POST',body:form,signal:AbortSignal.timeout(45000)});if(!response.ok)throw new Error('request');const data=await response.json();if(data.reply)setStatus(data.reply);const audio=data.audio_url||(data.audio_base64?'data:'+(data.audio_mime||'audio/mpeg')+';base64,'+data.audio_base64:'');if(audio){const player=new Audio(audio);await player.play().catch(()=>setStatus('Respuesta lista. Tocá nuevamente para reproducirla.'))}else if(!data.reply)setStatus('No recibimos una respuesta. Probá por WhatsApp.')}catch{setStatus('No pudimos procesar el audio. Continuá por WhatsApp o intentá nuevamente.')}}
  launcher.addEventListener('click',()=>panel.hidden?open():shut());close?.addEventListener('click',shut);record.addEventListener('pointerdown',event=>{pressing=true;startRecording(event)});record.addEventListener('pointerup',stopRecording);record.addEventListener('pointercancel',stopRecording);record.addEventListener('pointerleave',event=>{if(recording&&event.buttons===0)stopRecording(event)});record.addEventListener('keydown',event=>{if((event.code==='Space'||event.code==='Enter')&&!event.repeat){pressing=true;startRecording(event)}});record.addEventListener('keyup',event=>{if(event.code==='Space'||event.code==='Enter')stopRecording(event)});
}());
