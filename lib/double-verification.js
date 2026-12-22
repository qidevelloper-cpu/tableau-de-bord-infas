/* Révision INFAS — double vérification de l'administrateur (22/12/2026, photos approuvées par Daniel).
   Commun au tableau de bord et à la page des correcteurs. Code à 6 chiffres (TOTP : Google Authenticator…) géré par Supabase Auth.
   La base refuse aussi l'administrateur sans code (is_admin, supabase/outils/7_securite.sql) : cet écran ne suffit pas à protéger seul. */
window.DV = (function(){
  const esc = s => String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const SQL = "delete from auth.mfa_factors where user_id in (select auth_id from public.profiles where role = 'admin');";
  const reseau = e => /fetch|network|load failed|timeout/i.test(String(e && e.message || e || ''));
  function style(){ if(document.getElementById('dvcss')) return; const s = document.createElement('style'); s.id = 'dvcss';
    s.textContent = `.dvc{position:relative;display:flex;gap:8px;justify-content:center;margin:14px auto;max-width:330px}.dvc span{flex:1;max-width:46px;height:54px;border:2px solid var(--line,#ddd);border-radius:12px;display:grid;place-items:center;font-size:24px;font-weight:800}.dvc span.on{border-color:var(--violet,#6C3BF5)}
     .dvc input{position:absolute;inset:0;width:100%;height:100%;opacity:.01;font-size:24px;border:0;background:transparent}.dvc:focus-within{outline:3px solid rgba(108,59,245,.25);outline-offset:6px;border-radius:12px}.dvqr{display:block;margin:0 auto;width:190px;height:190px;background:#fff;border-radius:12px;border:1px solid #ddd;padding:6px;box-sizing:border-box}`;
    document.head.appendChild(s); }
  /* 6 cases, un seul champ (le clavier numérique et le remplissage automatique du téléphone marchent) */
  const cases = () => `<div class="dvc" id="dvc">${'<span></span>'.repeat(6)}<input id="dvi" inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-label="Code à 6 chiffres"></div>`;
  function brancher(fini){ style(); const i = document.getElementById('dvi'), S = [...document.querySelectorAll('#dvc span')]; let occupe = false;
    const peindre = ()=>S.forEach((s,k)=>{ s.textContent = i.value[k]||''; s.classList.toggle('on', !!i.value[k]); });
    const lancer = async ()=>{ if(occupe) return; if(!/^\d{6}$/.test(i.value)) return dire('Écris les 6 chiffres.'); occupe = true; dire('Vérification…', 1);
      const r = await fini(i.value); occupe = false; if(r!==true){ i.value = ''; peindre(); dire(r); i.focus(); } };
    i.oninput = ()=>{ i.value = i.value.replace(/\D/g,'').slice(0,6); peindre(); if(i.value.length===6) lancer(); };
    const b = document.getElementById('dvok'); if(b) b.onclick = lancer; setTimeout(()=>{ try{ i.focus({preventScroll:true}); }catch(e){} }, 50); }
  function dire(t, ok){ const m = document.getElementById('dvm'); if(m) m.innerHTML = t ? `<div class="msg ${ok?'ok':'bad'}">${esc(t)}</div>` : ''; }
  const frErreur = e => reseau(e) ? 'Connexion internet trop faible : réessaie.' : /rate|too many/i.test(String(e && e.message)) ? 'Trop d’essais : attends quelques minutes.' : /invalid|expired|code/i.test(String(e && e.message)) ? 'Code incorrect. Prends le nouveau code affiché et vérifie l’heure du téléphone.' : 'Erreur : ' + String(e && e.message || e);
  async function facteurs(SB){ const {data, error} = await SB.auth.mfa.listFactors(); if(error) throw error; return data.all.filter(f=>f.factor_type==='totp'); }
  /* faut-il demander le code ? frais = true : relire le compte (session ouverte avant l'activation) */
  async function besoin(SB, frais){ const {data, error} = await SB.auth.mfa.getAuthenticatorAssuranceLevel(); if(error) throw error; if(!data.currentLevel || data.currentLevel==='aal2') return false;
    if(data.nextLevel==='aal2') return true; return frais ? (await facteurs(SB)).some(f=>f.status==='verified') : false; }
  async function verifier(SB, code, L){ let err = null; for(const f of L || (await facteurs(SB)).filter(f=>f.status==='verified')){ const {error} = await SB.auth.mfa.challengeAndVerify({factorId:f.id, code}); if(!error) return true; err = error; if(reseau(error)) break; } return frErreur(err || 'aucun téléphone enregistré'); }
  /* écran de connexion, 2e étape */
  function ecran(SB, afficher, entrer, sortir){
    afficher(`<h1>Connexion administrateur</h1><p style="margin:0 0 4px">✅ Mot de passe correct</p><p class="muted" style="margin:0">Ouvre <b>Google Authenticator</b> et écris le code de « Révision INFAS ».</p>${cases()}<div id="dvm"></div>
      <button class="btn pri" id="dvok" style="width:100%;justify-content:center;margin-top:8px">Entrer</button><p class="muted" style="font-size:13.5px;margin:14px 0 0">Le code change toutes les 30 secondes. Il est demandé seulement quand tu te connectes, pas à chaque ouverture.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><button class="btn sm" id="dvperdu">Je n’ai plus mon téléphone</button><button class="btn sm" id="dvsortir">Se déconnecter</button></div><div id="dvaide"></div>`);
    brancher(async code=>{ try{ const r = await verifier(SB, code); if(r===true) entrer(); return r; }catch(e){ return frErreur(e); } });
    document.getElementById('dvsortir').onclick = sortir;
    document.getElementById('dvperdu').onclick = ()=>{ document.getElementById('dvaide').innerHTML = `<div class="msg" style="margin-top:12px"><b>1.</b> Tu as ajouté un téléphone de secours ? Son code marche ici.<br><b>2.</b> Sinon : connecte-toi à Supabase → SQL Editor → New query, colle cette ligne puis Run. La double vérification s’arrête ; reconnecte-toi avec ton mot de passe et réactive-la.</div><pre class="code" style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(SQL)}</pre>`; }; }
  return {esc, style, cases, brancher, dire, facteurs, besoin, verifier, ecran, frErreur};
})();
