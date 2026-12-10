export async function gameAudio(game, outcome, file) {
  const db=await new Promise((resolve,reject)=>{
    const request=indexedDB.open('rdu-victory-game-audio',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('songs');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('songs',file===undefined?'readonly':'readwrite');
      const songs=tx.objectStore('songs'),key=[game,outcome];
      const request=file===undefined?songs.get(key):file?songs.put(file,key):songs.delete(key);
      tx.oncomplete=()=>resolve(file===undefined?request.result:null);
      tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close();}
}
