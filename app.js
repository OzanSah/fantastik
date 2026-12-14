(() => {
  const $ = (selector, root=document) => root.querySelector(selector);
  const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const normalized = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('tr').replace(/[^a-z0-9]/g,'');
  const POINTS = [10, 9, 6, 3];
  const CUSTOM_KEY = 'kariyer-avi-custom-profiles-v1';
  const MATCH_SIZE_KEY = 'kariyer-avi-match-size-v1';
  const PLAYER_COUNT_KEY = 'kariyer-avi-player-count-v1';
  const HIGH_SCORES_KEY = 'futbolcu-tahmin-high-scores-v1';
  const excludedNames = new Set((window.PLAYER_EXCLUDED_NAMES||[]).map(normalized));

  let savedProfiles = readSaved();
  let previousId = null;
  let match = null;

  function readSaved(){ try { return JSON.parse(localStorage.getItem(CUSTOM_KEY) || '[]'); } catch { return []; } }
  function allProfiles(){
    const wikidata=(window.WIKIDATA_PLAYER_CATALOG||[]).filter(profile=>profile.playable);
    const openFootball=(window.OPENFOOTBALLBASE_PLAYER_CATALOG||[]).filter(profile=>profile.playable);
    const merged=[...wikidata,...openFootball,...window.PLAYER_POOL,...savedProfiles];
    const profiles=new Map();
    for(const profile of merged){
      const key=normalized(profile.name);
      const prior=profiles.get(key);
      if(!prior){profiles.set(key,profile);continue;}
      const clubs=[...(prior.clubs||[]),...(profile.clubs||[])];
      const uniqueClubs=[...new Map(clubs.map(item=>{
        const name=typeof item==='string'?item:item.name||'';
        return [normalized(name),item];
      })).values()];
      const merged={...prior,...profile,clubs:uniqueClubs};
      if(merged.eaFc&&Number.isFinite(Number(merged.eaFc.overallRating))){
        const overall=Number(merged.eaFc.overallRating);
        if(overall<=74){merged.ratingBand='1-4';delete merged.rating;}
        else if(overall===75){merged.rating=5;delete merged.ratingBand;}
        else{merged.ratingBand='6+';delete merged.rating;}
      }
      profiles.set(key,merged);
    }
    return [...profiles.values()].filter(profile=>!excludedNames.has(normalized(profile.name))).map(profile=>refreshCatalogClues(profile));
  }
  function refreshCatalogClues(profile){
    const career=profile.career||[];
    if(!profile.country||career.length<2||!Array.isArray(profile.clues)||profile.clues.length<4)return profile;
    const country=profile.country;
    const birthplace=profile.clueFacts?.find(fact=>fact.kind==='birthplace')?.place||String(profile.birthPlace||'').split(',').map(part=>part.trim()).filter(Boolean)[0]||'';
    const first=career[0].name||career[0].club||profile.clubs?.[0]?.name||profile.clubs?.[0];
    const second=career[1].name||career[1].club||profile.clubs?.[1]?.name||profile.clubs?.[1];
    const spell=(row,name)=>{
      const start=row?.startYear,end=row?.endYear;
      if(start&&end&&start!==end)return `${start}–${end} yılları arasında ${name} forması giydi.`;
      if(start)return `${start} yılından itibaren ${name} forması giydi.`;
      return `Kariyerinde ${name} forması giydi.`;
    };
    const countryFact=profile.countrySource?.includes('P1532')?`Bu futbolcu ${country} millî takımını temsil etti.`:`Bu futbolcu ${country} vatandaşıdır.`;
    const clues=[`${countryFact} Kariyerinde ${first} forması giydi.`];
    clues.push(birthplace?`${birthplace} doğumlu; kariyerinde ${second} forması da giydi.`:spell(career[1],second));
    const achievementFact=profile.clueFacts?.[2];
    if(achievementFact&&achievementFact.kind!=='career_spell'&&achievementFact.kind!=='career_list')clues.push(profile.clues[2]);
    else{
      const middle=career[Math.max(1,Math.floor(career.length/2))]||career[career.length-1];
      clues.push(spell(middle,middle.name||middle.club));
    }
    const clubs=[...new Set(career.map(row=>row.name||row.club).filter(Boolean))];
    clues.push(clubs.length?`Kariyerindeki kulüpler: ${clubs.join(', ')}.`:profile.clues[3]);
    return {...profile,clues};
  }
  const pool=allProfiles();
  const nameSuggestionPool=[...new Map(pool.filter(profile=>profile.name).map(profile=>[normalized(profile.name),{name:profile.name,country:profile.country||'',aliases:profile.aliases||[]}])).values()]
    .sort((a,b)=>a.name.localeCompare(b.name,'tr'));
  const openCareerCount=pool.filter(profile=>(profile.career||[]).some(spell=>spell.endYear==null)).length;
  $('#poolStats').textContent=`Havuzda ${pool.length} oyuncu profili var. ${openCareerCount} profilde kariyer dönemi kaynakta halen açık görünüyor; bu sayı aktiflik için yaklaşık bir işarettir. Kulüp geçmişleri Wikidata ve OpenFootballBase açık verilerinden geliyor.`;
  function renderPlayerInputs(count=Number($('#playerCount').value)||2){
    $('#playerCountBadge').textContent=`${count} OYUNCU`;
    $('#playerInputs').innerHTML=Array.from({length:count},(_,index)=>`<label class="field"><span><b class="player-dot ${index%2?'dot-b':'dot-a'}"></b> ${index+1}. oyuncu</span><input data-player-name="${index}" value="Oyuncu ${index+1}" maxlength="22" autocomplete="off"></label>`).join('');
  }
  $('#playerCount').addEventListener('change',event=>renderPlayerInputs(Number(event.target.value)));
  renderPlayerInputs();
  function aliasesFor(profile){ return [profile.name, ...(profile.aliases || [])].map(normalized).filter(Boolean); }
  let visibleSuggestions=[];
  let activeSuggestion=-1;
  function closeGuessSuggestions(){
    $('#guessSuggestionMenu').classList.add('is-hidden');
    $('#guessInput').setAttribute('aria-expanded','false');
    $('#guessInput').removeAttribute('aria-activedescendant');
    $('#guessSuggestionOptions').innerHTML='';
    visibleSuggestions=[];
    activeSuggestion=-1;
  }
  function renderGuessSuggestions(value){
    const query=normalized(value);
    if(query.length<2){closeGuessSuggestions();return;}
    const matches=nameSuggestionPool.filter(item=>{
      const names=[item.name,...item.aliases];
      return names.some(name=>normalized(name).startsWith(query)||String(name).trim().split(/\s+/).some(part=>normalized(part).startsWith(query)));
    });
    if(!matches.length){closeGuessSuggestions();return;}
    visibleSuggestions=matches.slice(0,10);
    activeSuggestion=-1;
    $('#guessSuggestionMeta').textContent=matches.length>10?`${matches.length} eşleşme · daha fazla sonuç için birkaç harf daha yaz`:`${matches.length} eşleşme`;
    $('#guessSuggestionOptions').innerHTML=visibleSuggestions.map((item,index)=>`<button id="guessSuggestion${index}" class="guess-suggestion" type="button" role="option" aria-selected="false" data-suggestion-index="${index}"><span>${esc(item.name)}</span>${item.country?`<small>${esc(item.country)}</small>`:''}</button>`).join('');
    $('#guessSuggestionMenu').classList.remove('is-hidden');
    $('#guessInput').setAttribute('aria-expanded','true');
  }
  function setActiveSuggestion(index){
    if(!visibleSuggestions.length)return;
    activeSuggestion=(index+visibleSuggestions.length)%visibleSuggestions.length;
    $$('.guess-suggestion').forEach((button,i)=>button.setAttribute('aria-selected',String(i===activeSuggestion)));
    $('#guessInput').setAttribute('aria-activedescendant',`guessSuggestion${activeSuggestion}`);
  }
  function chooseSuggestion(index){
    const item=visibleSuggestions[index];
    if(!item)return;
    $('#guessInput').value=item.name;
    closeGuessSuggestions();
    $('#guessInput').focus({preventScroll:true});
  }
  function uniqueNameParts(profile){
    const profiles=allProfiles();
    const partsFor=item=>[item.name,...(item.aliases||[])].flatMap(name=>String(name).trim().split(/\s+/).map(normalized)).filter(part=>part.length>=4);
    const counts=new Map();
    for(const item of profiles){
      for(const part of new Set(partsFor(item))) counts.set(part,(counts.get(part)||0)+1);
    }
    return new Set(partsFor(profile).filter(part=>counts.get(part)===1));
  }
  function isCorrect(profile, guess){
    const value=normalized(guess);
    if(!value)return false;
    const surnameAliases=[profile.name,...(profile.aliases||[])].flatMap(name=>{
      const parts=String(name).trim().split(/\s+/);
      return parts.slice(1).map((_,index)=>normalized(parts.slice(index+1).join(' ')));
    });
    return aliasesFor(profile).includes(value)||uniqueNameParts(profile).has(value)||surnameAliases.includes(value);
  }
  function setTab(name){
    $$('.tab').forEach(button => button.classList.toggle('is-active',button.dataset.tab===name));
    $$('.tab-panel').forEach(panel => panel.classList.toggle('is-active',panel.id===`${name}Tab`));
  }
  $$('.tab').forEach(button => button.addEventListener('click',()=>setTab(button.dataset.tab)));
  $$('[data-open-tab]').forEach(button=>button.addEventListener('click',()=>setTab(button.dataset.openTab)));

  function isRetiredByCareerHistory(profile){
    const career=profile?.career;
    if(!Array.isArray(career)||!career.length||career.some(spell=>spell.endYear==null||spell.endYear===''))return false;
    const years=career.map(spell=>Number(spell.endYear)).filter(Number.isFinite);
    return years.length>0&&Math.max(...years)<=2020;
  }
  function selectProfile(){
    const profiles=allProfiles();
    const choices=profiles.filter(profile=>profile.id!==previousId);
    const noImmediateRepeat=choices.length ? choices : profiles;
    const retiredLimit=match?.total===5?1:match?.total===10?2:Infinity;
    const eligible=noImmediateRepeat.filter(profile=>!isRetiredByCareerHistory(profile)||match.retiredCount<retiredLimit);
    const pool=eligible.length?eligible:noImmediateRepeat;
    if(!pool.length) return null;
    const selected=pool[Math.floor(Math.random()*pool.length)];
    previousId=selected.id;
    if(match&&isRetiredByCareerHistory(selected))match.retiredCount++;
    return selected;
  }
  function beginMatch(){
    const inputs=$$('[data-player-name]');
    const names=inputs.map((input,index)=>input.value.trim()||`Oyuncu ${index+1}`);
    match={names,scores:names.map(()=>0),total:Number($('#roundCount').value),round:-1,starter:0,stage:0,profile:null,retiredCount:0,revealed:1,hintTaken:false,ended:false};
    localStorage.setItem(MATCH_SIZE_KEY,String(match.total));
    localStorage.setItem(PLAYER_COUNT_KEY,String(names.length));
    $('#setupPanel').classList.add('is-hidden');$('#gamePanel').classList.remove('is-hidden');
    startRound();
  }
  function startRound(){
    if(match.round+1>=match.total){finishMatch();return;}
    match.round+=1;match.starter=match.round%match.names.length;match.stage=0;match.revealed=1;match.hintTaken=false;match.ended=false;match.profile=selectProfile();
    $('#roundResult').classList.add('is-hidden');$('#roundResult').innerHTML='';$('#gameMessage').textContent='';$('#gameMessage').className='game-message';$('#guessInput').value='';closeGuessSuggestions();
    $('#nextRound').classList.add('is-hidden');$('#guessForm').classList.remove('is-hidden');$('#gameActions').classList.remove('is-hidden');$('#passTurn').classList.remove('is-hidden');
    renderMatch();
  }
  function currentPlayer(){return (match.starter+match.stage)%match.names.length;}
  function currentBase(){return POINTS[match.stage] ?? 0;}
  function ratingGroup(profile){if(profile?.ratingBand==='1-4')return 'low';if(profile?.ratingBand==='6+')return 'normal';const rating=Number(profile?.rating);if(rating===5)return 'five';if(rating>=1&&rating<=4)return 'low';return 'normal';}
  function ratingMultiplier(profile){const group=ratingGroup(profile);return group==='low'?5:group==='five'?2:1;}
  function currentScore(){return Math.max(0,currentBase()-(match.hintTaken?2:0))*ratingMultiplier(match.profile);}
  function renderMatch(message='',kind=''){
    if(!match?.profile)return;
    $('#roundLabel').textContent=`TUR ${match.round+1} / ${match.total}`;
    $('#turnName').textContent=match.names[currentPlayer()];
    $('#availablePoints').textContent=currentScore();
    const activeClueIndex=match.revealed-1;
    $('#clueNumber').textContent=`İPUCU ${activeClueIndex+1}`;
    $('#clueText').textContent=match.profile.clues[activeClueIndex];
    const bonusRating=Number(match.profile.rating);
    const bonusGroup=ratingGroup(match.profile);
    const hasBonus=bonusGroup==='low'||bonusGroup==='five';
    $('#bonusStar').classList.toggle('is-hidden',!hasBonus);
    $('#bonusStar').classList.toggle('bonus-star-flashing',bonusGroup==='low');
    $('#bonusStar').title=bonusGroup==='low'?'Rating 1–4: puanlar ×5':bonusGroup==='five'?'Rating 5: puanlar ×2':'';
    $('#requestHint span').textContent=ratingMultiplier(match.profile)>1?`−${2*ratingMultiplier(match.profile)} puan`:'−2 puan';
    $('#gameHintList').innerHTML=match.profile.clues.slice(0,activeClueIndex).map((clue,index)=>`<div class="revealed-hint"><span>İPUCU ${index+1}</span>${esc(clue)}</div>`).join('');
    const hintAvailable=match.stage>0&&!match.hintTaken&&match.revealed<match.profile.clues.length;
    $('#requestHint').classList.toggle('is-hidden',!hintAvailable);
    $('#passTurn').disabled=match.ended;
    $('#guessInput').focus({preventScroll:true});
    renderScoreRows();
    if(message){$('#gameMessage').textContent=message;$('#gameMessage').className=`game-message ${kind}`;}
  }
  function renderScoreRows(){
    $('#scoreRows').innerHTML=match.names.map((name,index)=>`<div class="score-row ${!match.ended&&currentPlayer()===index?'current':''}"><span class="score-player"><b class="player-dot ${index?'dot-b':'dot-a'}"></b>${esc(name)}</span><strong class="score-number">${match.scores[index]}</strong></div>`).join('');
  }
  function submitGuess(event){
    event.preventDefault();if(!match||match.ended)return;
    const guess=$('#guessInput').value.trim();if(!guess)return;
    if(isCorrect(match.profile,guess)){
      const winner=currentPlayer();const score=currentScore();match.scores[winner]+=score;
      const multiplier=ratingMultiplier(match.profile);
      endRound(`${esc(match.names[winner])} doğru bildi!`,`${score} puan kazandı.${multiplier>1?` Rating bonusu: ×${multiplier}.`:''}`,winner);
    }else advanceOpportunity(`“${guess}” doğru değil. Sıra sıradaki oyuncuda.`,'bad');
  }
  function requestHint(){
    if(!match||match.ended||match.hintTaken||match.revealed>=match.profile.clues.length)return;
    match.revealed+=1;match.hintTaken=true;$('#gameMessage').textContent=`Ek ipucu açıldı. Bu tahmin hakkı ${currentScore()} puan.`;$('#gameMessage').className='game-message';renderMatch($('#gameMessage').textContent,'');
  }
  function advanceOpportunity(reason,kind=''){
    if(match.stage>=3){endRound('Bu turda doğru tahmin çıkmadı.','Tur 0 puanla tamamlandı.',null);return;}
    match.stage+=1;match.hintTaken=false;$('#guessInput').value='';closeGuessSuggestions();
    const nextName=match.names[currentPlayer()];renderMatch(`${reason} Şimdi sıra ${nextName}’de.`,kind);
  }
  function passTurn(){if(!match||match.ended)return;advanceOpportunity(`${match.names[currentPlayer()]} pas geçti.`);}
  function portraitMarkup(profile,small=false){
    const url=safeImageUrl(profile.photo);
    return `<div class="portrait ${small?'portrait-small':''}">${url?`<img src="${esc(url)}" alt="${esc(profile.name)}" loading="lazy" onerror="this.remove()">`:''}</div>`;
  }
  function safeImageUrl(value){try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)?url.href:'';}catch{return ''}}
  function playerArticleMarkup(profile){
    if(!safeImageUrl(profile.photo))return '';
    const articleTitle=profile.wikipediaTitle||profile.career?.find(spell=>spell.sourceTitle)?.sourceTitle||profile.clueFacts?.find(fact=>fact.sourceTitle)?.sourceTitle||profile.name;
    const article=safeImageUrl(profile.wikipediaUrl)||`https://en.wikipedia.org/wiki/${encodeURIComponent(String(articleTitle||'').trim().replace(/\s+/g,'_'))}`;
    return `<small class="photo-credit">Oyuncu maddesi: <a href="${esc(article)}" target="_blank" rel="noreferrer">Wikipedia</a></small>`;
  }
  function clubBadges(profile){
    return (profile.clubs||[]).slice(0,7).map(item=>{const club=typeof item==='string'?item:item.name||'';const initials=club.split(/[\s-]+/).filter(Boolean).slice(0,2).map(word=>word[0]).join('').toUpperCase();return `<span class="club-badge" title="${esc(club)}">${esc(initials)}</span>`}).join('');
  }
  function answerMarkup(profile){
    const ea=profile.eaFc;
    const category=ea?.positionCategory||'';
    const position=ea?.position||'';
    const positionLabel=category?`${category}${position?` (${position})`:''}`:position;
    const sourceMeta=positionLabel?`<div class="answer-profile-meta"><span class="answer-position">Mevki: ${esc(positionLabel)}</span></div>`:'';
    return `<div class="answer-card"><div class="answer-info"><div class="answer-name-row">${portraitMarkup(profile,true)}<h3>${esc(profile.name)}</h3></div><p>${esc(profile.country||'')}</p>${sourceMeta}<div class="answer-clubs">${clubBadges(profile)}</div>${playerArticleMarkup(profile)}</div></div>`;
  }
  function endRound(title,copy,winner){
    match.ended=true;$('#guessForm').classList.add('is-hidden');$('#requestHint').classList.add('is-hidden');$('#passTurn').classList.add('is-hidden');$('#roundResult').classList.remove('is-hidden');
    $('#roundResult').innerHTML=`<h3>${title}</h3><p>${copy}</p>${answerMarkup(match.profile)}`;
    $('#gameMessage').textContent='';$('#nextRound').classList.remove('is-hidden');$('#nextRound').textContent=match.round+1>=match.total?'Maç sonucunu gör':'Sonraki futbolcu →';renderScoreRows();
  }
  function finishMatch(){
    saveMatchHighScores();
    const high=Math.max(...match.scores),winners=match.names.filter((_,index)=>match.scores[index]===high);
    const result=winners.length>1?'Maç berabere bitti.':`${winners[0]} maçı kazandı.`;
    const scoreLines=match.names.map((name,index)=>`${esc(name)}: ${match.scores[index]}`).join(' · ');
    $('#roundResult').classList.remove('is-hidden');$('#roundResult').innerHTML=`<h3>${esc(result)}</h3><p>Final skoru: ${scoreLines}</p><button id="restartMatch" class="button button-primary" type="button">Yeni maç başlat <span>↻</span></button>`;
    $('#roundLabel').textContent='MAÇ TAMAMLANDI';$('#turnName').textContent='Maç tamamlandı';$('#availablePoints').textContent='—';$('#clueNumber').textContent='SONUÇ';$('#bonusStar').classList.add('is-hidden');$('#clueText').textContent='Tüm katılımcıların puanları toplandı.';$('#gameHintList').innerHTML='';$('#guessForm').classList.add('is-hidden');$('#requestHint').classList.add('is-hidden');$('#passTurn').classList.add('is-hidden');$('#nextRound').classList.add('is-hidden');$('#endMatch').textContent='Yeni maç';$('#restartMatch').addEventListener('click',resetMatch);renderScoreRows();
  }
  function readHighScores(){try{return JSON.parse(localStorage.getItem(HIGH_SCORES_KEY)||'[]').filter(row=>row&&typeof row.name==='string'&&Number.isFinite(Number(row.score))&&Number.isFinite(Date.parse(row.completedAt)));}catch{return [];}}
  function saveMatchHighScores(){
    if(match.highScoresSaved)return;
    const completedAt=new Date().toISOString();
    const rows=readHighScores();
    match.names.forEach((name,index)=>rows.push({name,score:match.scores[index],rounds:match.total,completedAt}));
    rows.sort((a,b)=>Number(b.score)-Number(a.score)||new Date(b.completedAt)-new Date(a.completedAt));
    try{localStorage.setItem(HIGH_SCORES_KEY,JSON.stringify(rows.slice(0,100)));}catch{}
    match.highScoresSaved=true;
    renderHighScores();
  }
  function renderHighScores(){
    const rows=readHighScores();
    $('#highScoreRows').innerHTML=rows.map((row,index)=>`<div class="high-score-row"><span class="high-score-name"><b>${index+1}</b>${esc(row.name)}</span><strong>${Number(row.score)}</strong><time datetime="${esc(row.completedAt)}">${esc(new Intl.DateTimeFormat('tr-TR',{dateStyle:'medium',timeStyle:'short'}).format(new Date(row.completedAt)))}</time></div>`).join('');
    $('#highScoreEmpty').classList.toggle('is-hidden',rows.length>0);
  }
  function resetMatch(){match=null;$('#gamePanel').classList.add('is-hidden');$('#setupPanel').classList.remove('is-hidden');$('#endMatch').textContent='Maçı bitir';$('#guessForm').classList.remove('is-hidden');$('#passTurn').classList.remove('is-hidden');$('#roundResult').classList.add('is-hidden');$('#playerCount').value='2';renderPlayerInputs(2);}
  $('#startMatch').addEventListener('click',beginMatch);
  $('#guessForm').addEventListener('submit',submitGuess);
  $('#guessInput').addEventListener('input',event=>renderGuessSuggestions(event.target.value));
  $('#guessInput').addEventListener('keydown',event=>{
    if(event.key==='ArrowDown'&&visibleSuggestions.length){event.preventDefault();setActiveSuggestion(activeSuggestion+1);}
    else if(event.key==='ArrowUp'&&visibleSuggestions.length){event.preventDefault();setActiveSuggestion(activeSuggestion<=0?visibleSuggestions.length-1:activeSuggestion-1);}
    else if(event.key==='Enter'&&visibleSuggestions.length){event.preventDefault();chooseSuggestion(activeSuggestion>=0?activeSuggestion:0);}
    else if(event.key==='Escape'&&!$('#guessSuggestionMenu').classList.contains('is-hidden')){event.preventDefault();closeGuessSuggestions();}
  });
  $('#guessSuggestionOptions').addEventListener('mousedown',event=>{if(event.target.closest('.guess-suggestion'))event.preventDefault();});
  $('#guessSuggestionOptions').addEventListener('click',event=>{const option=event.target.closest('.guess-suggestion');if(option)chooseSuggestion(Number(option.dataset.suggestionIndex));});
  $('#guessInput').addEventListener('blur',()=>window.setTimeout(closeGuessSuggestions,120));
  $('#requestHint').addEventListener('click',requestHint);
  $('#passTurn').addEventListener('click',passTurn);
  $('#nextRound').addEventListener('click',()=>{if(match.round+1>=match.total)finishMatch();else startRound();});
  $('#endMatch').addEventListener('click',()=>{if(match?.ended&&match.round+1>=match.total)resetMatch();else if(window.confirm('Bu maçı bitirip kurulum ekranına dönmek istiyor musun?'))resetMatch();});

  const rounds=localStorage.getItem(MATCH_SIZE_KEY);if(rounds&&['5','10'].includes(rounds))$('#roundCount').value=rounds;
  const savedPlayerCount=localStorage.getItem(PLAYER_COUNT_KEY);if(savedPlayerCount&&['1','2','3','4'].includes(savedPlayerCount)){$('#playerCount').value=savedPlayerCount;renderPlayerInputs(Number(savedPlayerCount));}
  renderHighScores();
})();
