/* 광고 로더: 아래 값이 비어 있으면 아무 것도 하지 않음 */
(function(){
  var AD = {
    socialBar: 'https://bauval.org/14/a29f7e4699d2f8f35489046203eeded5',   // Adsterra Social Bar 스크립트 URL
    nativeSrc: 'https://bauval.org/21/1f6143a4a5b24595fae428b4e5e8b880',   // Adsterra Native Banner 스크립트 URL
    nativeId:  'container-1f6143a4a5b24595fae428b4e5e8b880'    // Native Banner 컨테이너 id
  };
  function add(src){ var s=document.createElement('script'); s.async=true; s.setAttribute('data-cfasync','false'); s.src=src; document.body.appendChild(s); }
  if (AD.socialBar) add(AD.socialBar);
  if (AD.nativeSrc && AD.nativeId){
    var slot=document.getElementById('ad-slot');
    if (slot){ var d=document.createElement('div'); d.id=AD.nativeId; slot.appendChild(d); slot.style.display='block'; add(AD.nativeSrc); }
  }
})();
