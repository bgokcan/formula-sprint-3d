// Formula Sprint 3D — web sürümü için hesapsız online katman.
// claude.ai dışında window.claude yoktur; oyunun kullandığı room API'sini
// (presence + onPeers) WebRTC P2P (Trystero, Nostr sinyal) ile sağlar. Üyelik/sunucu yok.
(function(){
  if(window.claude)return;
  var APP='bgokcan.github.io/formula-sprint-3d',ROOM='lobby-v3',STALE=12000;
  var rid=function(){var s='',c='abcdefghijklmnopqrstuvwxyz0123456789';for(var i=0;i<12;i++)s+=c[Math.random()*36|0];return 'w'+s;};
  var roomP=null;
  function makeRoom(){
    return import('./trystero.mjs').then(function(T){
      var room=T.joinRoom({appId:APP,identity:'none'},ROOM);
      var act=room.makeAction('pr'),ME=rid(),mine=null,peers={},cbs=[],lost=[],last=0,timer=null,pending=false;
      function emit(){
        var now=Date.now(),list=[{peer:ME,kind:'viewer',sameTab:true,presence:mine,updatedAt:now}];
        Object.keys(peers).forEach(function(k){var v=peers[k];if(now-v.at>STALE){delete peers[k];return;}
          if(v.pr)list.push({peer:v.id,kind:'viewer',sameTab:false,presence:v.pr,updatedAt:v.at});});
        cbs.forEach(function(f){try{f({peers:list});}catch(e){console.error(e);}});
      }
      function flush(){timer=null;if(!pending)return;pending=false;last=Date.now();
        act.send({id:ME,pr:mine}).catch(function(){});}
      act.onMessage(function(d,ctx){if(!d||typeof d.id!=='string'||d.id===ME)return;
        peers[ctx.peerId]={id:d.id,pr:d.pr||null,at:Date.now()};emit();});
      room.onPeerJoin(function(){pending=true;flush();});
      room.onPeerLeave(function(ctx){delete peers[ctx.peerId];emit();});
      try{room.onError(function(e){console.warn('[net]',e&&e.code,e&&e.message);});}catch(e){}
      // kimse yoksa bile listeyi tazele (eskiyen oyuncuları düşür) + düzenli kalp atışı
      setInterval(function(){emit();if(Date.now()-last>1500){pending=true;flush();}},1000);
      window.addEventListener('pagehide',function(){try{room.leave();}catch(e){}});
      return {
        presence:function(pr){mine=pr;pending=true;
          // en fazla ~12/sn gönder
          if(!timer){var w=Math.max(0,80-(Date.now()-last));timer=setTimeout(flush,w);}
          return Promise.resolve();},
        onPeers:function(cb,onLost){cbs.push(cb);if(onLost)lost.push(onLost);setTimeout(emit,0);},
        _self:ME,_count:function(){return Object.keys(peers).length;}
      };
    });
  }
  window.claude={web:true,use:function(name){
    if(name==='room'){if(!roomP)roomP=makeRoom().catch(function(e){console.warn('[net] yok',e);return null;});return roomP;}
    return Promise.resolve(null);
  }};
})();
