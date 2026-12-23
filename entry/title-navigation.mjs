// A single public title owner. Never carry stale campaign listeners into the title.
export function returnToMainMenu(view=window,{audio=false,notice=false}={}){
  const url=new URL(view.location.href);
  url.searchParams.set('menu','main');
  if(audio)url.searchParams.set('title-sound','on');else url.searchParams.delete('title-sound');
  if(notice)url.searchParams.set('title-notice','retry');else url.searchParams.delete('title-notice');
  url.hash='';
  view.location.replace(url.href);
}
