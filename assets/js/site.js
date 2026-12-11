(() => {
  const el = (id) => document.getElementById(id);
  const form = el('lista-form');
  if (!form) return;

  const interesse = el('interesse'), organizacao = el('organizacao');
  const ajusta = () => {
    const pede = interesse.value !== 'play';
    organizacao.hidden = !pede;
    organizacao.querySelector('input').required = pede;
  };
  interesse.addEventListener('change', ajusta);
  document.querySelectorAll('[data-interesse]').forEach((a) => a.addEventListener('click', () => { interesse.value = a.dataset.interesse; ajusta(); }));
  ajusta();
  el('inicio').value = Date.now();

  const erro = new URLSearchParams(location.search).get('erro');
  if (erro) {
    const nomes = { nome: 'o nome', email: 'o e-mail', interesse: 'o que você quer fazer', organizacao: 'o nome da organização', autorizacao: 'a autorização' };
    const faltas = erro.split(',').map((c) => nomes[c]).filter(Boolean);
    el('aviso').textContent = faltas.length ? 'Confira ' + faltas.join(', ') + ' e envie de novo.' : 'Não deu para enviar. Tente de novo.';
    el('aviso').hidden = false;
    const campos = { nome: 'name', email: 'email', interesse: 'interest', organizacao: 'organization', autorizacao: 'consent' };
    erro.split(',').filter((c) => campos[c]).forEach((c) => {
      const campo = form.elements[campos[c]];
      campo.setAttribute('aria-invalid', 'true');
      campo.addEventListener('input', () => campo.removeAttribute('aria-invalid'), { once: true });
    });
  }

  const envio = form.querySelector('[type=submit]');
  form.addEventListener('submit', () => { envio.disabled = true; envio.textContent = 'Enviando...'; });
  window.addEventListener('pageshow', () => { envio.disabled = false; envio.textContent = 'Entrar na lista'; });

  const PASTA = 'assets/images/jogo/';
  const SONS = ['pergunta', 'relogio', 'tempo', 'acerto', 'ponto', 'moeda', 'quase', 'erro', 'palpite', 'rival', 'vitoria', 'derrota', 'travessura'];
  const sons = {};
  const LACO = [20.571406, 75.428531];
  let audio, volume, musica, mudo = false, altura = 0.45, pedida = false;
  try { mudo = localStorage.getItem('som') === 'desligado'; } catch {}
  const busca = (nome) => fetch('assets/sounds/' + nome + '.mp3')
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
    .then((b) => audio.decodeAudioData(b))
    .catch(() => null);
  const tocaTema = () => {
    if (pedida || navigator.connection?.saveData) return;
    pedida = true;
    busca('tema').then((som) => {
      if (!som) { pedida = false; return; }
      const fonte = audio.createBufferSource();
      musica = audio.createGain();
      musica.gain.value = 0;
      musica.gain.setTargetAtTime(altura, audio.currentTime, 0.6);
      fonte.buffer = som;
      fonte.loop = true;
      [fonte.loopStart, fonte.loopEnd] = LACO;
      fonte.connect(musica).connect(volume);
      fonte.start();
    });
  };
  const poeAltura = (a) => {
    altura = a;
    if (musica) musica.gain.setTargetAtTime(a, audio.currentTime, 0.4);
  };
  const desperta = () => {
    if (audio.state !== 'running' || mudo) return;
    if (!sons.pergunta) SONS.forEach((nome) => { sons[nome] = busca(nome); });
    tocaTema();
  };
  const preparaSom = () => {
    if (!window.AudioContext || mudo) return;
    if (!audio) {
      audio = new AudioContext();
      volume = audio.createGain();
      volume.gain.value = 0.7;
      volume.connect(audio.destination);
      audio.addEventListener('statechange', desperta);
    }
    if (audio.state !== 'running') audio.resume().catch(() => {});
    desperta();
  };
  const toca = (nome, espera = 0) => {
    if (!audio || mudo || document.hidden || !sons[nome]) return;
    const pedido = performance.now();
    sons[nome].then((som) => {
      if (!som || mudo || performance.now() - pedido > 800) return;
      const fonte = audio.createBufferSource();
      fonte.buffer = som;
      fonte.connect(volume);
      fonte.start(audio.currentTime + espera);
    });
  };
  const mostraSom = () => {
    const rotulo = mudo ? 'Ligar som' : 'Desligar som';
    el('j-som').classList.toggle('mudo', mudo);
    el('j-som').setAttribute('aria-label', rotulo);
    el('j-som').title = rotulo;
  };
  el('j-som').hidden = !window.AudioContext;
  mostraSom();
  el('j-som').addEventListener('click', () => {
    mudo = !mudo;
    try { localStorage.setItem('som', mudo ? 'desligado' : 'ligado'); } catch {}
    mostraSom();
    preparaSom();
    if (!audio) return;
    volume.gain.setTargetAtTime(mudo ? 0 : 0.7, audio.currentTime, 0.06);
    setTimeout(() => { if (mudo) audio.suspend(); }, 300);
  });
  ['pointerup', 'click', 'keydown'].forEach((tipo) => window.addEventListener(tipo, (e) => {
    if (document.documentElement.classList.contains('abrir') || e.target.closest?.('#j-som')) return;
    preparaSom();
  }));
  preparaSom();
  const abertura = el('abertura');
  if (document.documentElement.classList.contains('abrir')) {
    const fora = [...document.body.children].filter((n) => n !== abertura && n.tagName !== 'SCRIPT');
    fora.forEach((n) => { n.inert = true; });
    el('abertura-entra').focus();
    const entra = () => {
      if (!document.documentElement.classList.contains('abrir') || abertura.classList.contains('sai')) return;
      fora.forEach((n) => { n.inert = false; });
      preparaSom();
      abertura.classList.add('sai');
      const fim = () => { document.documentElement.classList.remove('abrir'); el('conteudo').focus({ preventScroll: true }); };
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) fim(); else abertura.addEventListener('animationend', fim, { once: true });
      if (window.medir) medir();
      if (window.gtag) gtag('event', 'abertura');
    };
    abertura.addEventListener('click', (e) => { if (!e.target.closest('a')) entra(); });
    window.addEventListener('keydown', (e) => {
      if (['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      if (e.key === 'Escape') e.preventDefault();
      if ((e.target === el('abertura-entra') || e.target.closest?.('a')) && (e.key === 'Enter' || e.key === ' ')) return;
      entra();
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (!audio) return;
    if (document.hidden) audio.suspend(); else if (!mudo) audio.resume();
  });

  const Q = [
    ['Qual é o maior planeta do Sistema Solar?', ['Júpiter'], ['Saturno', 'Netuno'], 'Qual é o planeta mais quente do Sistema Solar?'],
    ['Que ave é símbolo da sabedoria?', ['Coruja'], ['Águia', 'Pavão'], 'Que ave é símbolo da paz?'],
    ['Quem escreveu Dom Casmurro?', ['Machado de Assis', 'Machado'], ['José de Alencar', 'Eça de Queirós'], 'Quem escreveu O Cortiço?'],
  ];
  const limpa = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').trim().replace(/^(o|a|os|as) /, '').replace(/\s+/g, ' ');
  const dist = (a, b) => {
    let p = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const c = [i];
      for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      p = c;
    }
    return p[b.length];
  };
  const folga = (x, ajuste) => ajuste ?? (/\d/.test(x) ? 0 : x.length >= 10 ? 2 : x.length >= 5 ? 1 : 0);
  const falta = (palpite, n) => Math.min(...Q[n][1].map((r) => {
    const x = limpa(r), tol = folga(x, Q[n][4]?.tolerancia);
    return Math.max(0, dist(palpite, x) - tol);
  }));

  let fase = 'parado', n = 0, fim = 0, primeiro = 0, acertos = {}, robos = [], ultimo = '', mostrado, olhos, relogio, preso = false, deve = false, avisado = false;
  let pontos = { Você: 0, Bia: 0, Caio: 0 };
  const blocos = Array.from({ length: 30 }, (_, i) => {
    const a = (i / 30) * Math.PI * 2 - Math.PI / 2, b = document.createElement('i');
    b.style.left = Math.round((94 + 84 * Math.cos(a)) / 4) * 4 + 'px';
    b.style.top = Math.round((94 + 84 * Math.sin(a)) / 4) * 4 + 'px';
    el('j-blocos').append(b);
    return b;
  });

  const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fala = (texto, ok) => {
    const li = document.createElement('li');
    if (ok) li.className = 'ok';
    if (texto.startsWith('Grok') && !calmo()) {
      const visto = document.createElement('span'), lido = document.createElement('span');
      visto.setAttribute('aria-hidden', 'true');
      lido.className = 'so-leitor'; lido.textContent = texto;
      li.append(visto, lido);
      let i = 0;
      const escreve = setInterval(() => {
        visto.textContent = texto.slice(0, ++i);
        if (i >= texto.length) { clearInterval(escreve); li.classList.add('dito'); }
      }, 35);
    } else li.textContent = texto;
    el('j-log').append(li);
    while (el('j-log').children.length > 6) el('j-log').firstChild.remove();
  };
  const placar = () => el('j-placar').replaceChildren(...Object.entries(pontos).sort((a, b) => b[1] - a[1]).map(([quem, p]) => {
    const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = quem; dd.textContent = p; d.append(dt, dd);
    return d;
  }));
  const rosto = (nome) => { if (nome !== olhos) { olhos = nome; el('j-coruja').src = PASTA + 'coruja-' + nome + '.png'; } };
  const pinta = (resta, total) => {
    const s = Math.ceil(resta);
    if (s === mostrado) return;
    mostrado = s;
    el('j-num').textContent = s;
    if (fase === 'aberta' && s >= 1 && s <= 5 && !acertos['Você'] && !preso) toca('relogio');
    const off = 30 - Math.round((s / total) * 30);
    blocos.forEach((b, i) => b.classList.toggle('off', i < off));
    el('j-num').parentElement.classList.toggle('quente', s <= 5 && fase === 'aberta');
  };
  const festa = (g) => {
    el('j-mais').textContent = '+' + g;
    el('j-moedas').replaceChildren(...Array.from({ length: g }, (_, i) => {
      const m = new Image(16, 16);
      m.src = PASTA + 'moeda.png'; m.alt = ''; m.className = 'moeda';
      m.style.setProperty('--x', (i - (g - 1) / 2) * 40 + 'px');
      m.style.animationDelay = i * 0.12 + 's';
      return m;
    }));
  };
  const apaga = () => { el('j-mais').textContent = ''; el('j-moedas').replaceChildren(); };

  const acerta = (quem) => {
    if (acertos[quem]) return;
    const agora = Date.now(), g = !primeiro || agora - primeiro <= 1000 ? 3 : 1;
    if (!primeiro) { primeiro = agora; fim = Math.min(fim, agora + 20000); }
    acertos[quem] = g;
    pontos[quem] += g;
    if (quem === 'Você') { festa(g); el('j-palpite').value = ''; el('j-palpite').disabled = true; el('j-botao').disabled = true; el('j-palpite').placeholder = 'Acertou! Aguarde'; toca(g === 3 ? 'acerto' : 'ponto'); for (let i = 0; i < g; i++) toca('moeda', 0.35 + i * 0.12); } else toca('rival');
    fala(quem + ' acertou! +' + g, true);
    placar();
    confere();
  };
  const confere = () => { if (Object.keys(pontos).every((q) => acertos[q] || (preso && q === 'Você'))) fecha(); };
  const pune = (gesto) => {
    if (preso || avisado) return;
    avisado = true;
    const acertou = acertos['Você'];
    deve = !!acertou && n + 1 < Q.length;
    fala('Grok viu você ' + gesto + '. ' + (!acertou ? 'Você perdeu a rodada.' : deve ? 'Você perdeu a próxima rodada.' : 'Dessa vez, passa.'), true);
    toca('travessura');
    if (acertou) return;
    preso = true;
    el('j-palpite').disabled = true;
    if (gesto === 'copiar') el('j-palpite').value = '';
    el('j-palpite').placeholder = 'Você perdeu a rodada';
    el('j-botao').disabled = true;
    confere();
  };
  let mosaicoVez;
  const mosaico = (troca) => {
    const caixa = document.querySelector('.pergunta'), passos = ['m4', 'm8', 'm12', 'm16', '', 'm16', 'm12', 'm8', 'm4', null];
    clearInterval(mosaicoVez);
    caixa.classList.remove('m4', 'm8', 'm12', 'm16');
    if (calmo()) { troca(); return; }
    let i = 0;
    mosaicoVez = setInterval(() => {
      const p = passos[i++];
      caixa.classList.remove('m4', 'm8', 'm12', 'm16');
      if (p === '') { troca(); caixa.classList.add('m16'); } else if (p) caixa.classList.add(p); else clearInterval(mosaicoVez);
    }, 45);
  };
  const iris = (alvo, meio) => {
    if (calmo()) { meio(); return; }
    const r = alvo.getBoundingClientRect(), ve = r.bottom > 0 && r.top < innerHeight;
    const x = ve ? r.left + r.width / 2 : innerWidth / 2, y = ve ? r.top + r.height / 2 : innerHeight / 2;
    const d = 2 * Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const c = document.createElement('div');
    c.className = 'iris';
    c.style.cssText = `left:${x}px;top:${y}px;--d:${d}px`;
    document.body.append(c);
    setTimeout(() => {
      meio();
      c.classList.add('abre');
      c.addEventListener('animationend', () => c.remove(), { once: true });
    }, 800);
  };
  const abre = () => {
    fase = 'aberta'; primeiro = 0; acertos = {}; fim = Date.now() + 30000; mostrado = null;
    preso = deve; deve = false; avisado = false;
    apaga();
    toca('pergunta');
    poeAltura(0.2);
    el('j-log').replaceChildren();
    const vez0 = n;
    mosaico(() => {
      el('j-rotulo').textContent = 'Pergunta ' + (vez0 + 1) + ' de ' + Q.length;
      el('j-pergunta').textContent = Q[vez0][0];
    });
    el('j-palpite').disabled = preso;
    el('j-palpite').value = '';
    el('j-palpite').placeholder = preso ? 'Você perdeu a rodada' : 'Sua resposta';
    el('j-palpite').focus({ preventScroll: true });
    el('j-botao').textContent = 'Enviar';
    el('j-botao').disabled = preso;
    if (preso) fala('Grok: você está fora desta rodada.', true);
    const vez = n;
    robos = ['Bia', 'Caio'].flatMap((quem, i) => {
      const t = 9000 + Math.random() * 13000, lista = [[Date.now() + t / 2, () => { fala(quem + ': ' + Q[vez][2][i]); toca('palpite'); }]];
      return Math.random() < 0.8 ? [...lista, [Date.now() + t, () => acerta(quem)]] : lista;
    });
  };
  const fecha = () => {
    if (fase !== 'aberta') return;
    fase = 'resultado'; robos = [];
    if (!primeiro) toca('tempo');
    fim = Date.now() + 5000; mostrado = null;
    fala('Resposta: ' + Q[n][1][0], true);
    el('j-palpite').disabled = true;
    el('j-palpite').value = '';
    el('j-palpite').placeholder = n + 1 < Q.length ? 'A próxima pergunta já vem' : 'Fim do treino';
    el('j-botao').disabled = true;
  };
  const junta = (nomes) => nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] : nomes[0];
  const resumo = (lista) => {
    const meus = pontos['Você'], lideres = lista.filter((l) => l.pos === 1).map((l) => l.quem);
    const eu = lista.find((l) => l.quem === 'Você'), iguais = lista.filter((l) => l.pos === eu.pos).map((l) => l.quem);
    const soma = meus + (meus === 1 ? ' ponto' : ' pontos');
    if (!lista[0].p) return ['Ninguém pontuou', 'Grok levou a melhor sobre vocês três.'];
    if (eu.pos === 1) return iguais.length > 1 ? ['Empate!', junta(iguais) + ' dividem o primeiro lugar, com ' + soma + '.'] : ['Você venceu!', 'Com ' + soma + ', você já garantiu o respeito de Grok.'];
    return [junta(lideres) + (lideres.length > 1 ? ' venceram' : ' venceu'), !meus ? 'Desta vez você não marcou pontos, mas dá para tentar de novo.' : iguais.length > 1 ? junta(iguais) + ' empataram em segundo, com ' + soma + '.' : 'Você ficou em ' + (eu.pos === 2 ? 'segundo' : 'terceiro') + ', com ' + soma + '.'];
  };
  const final = el('final');
  const revela = (ganhou) => {
    const todos = Object.entries(pontos).sort((a, b) => b[1] - a[1]);
    const lista = todos.map(([quem, p]) => ({ quem, p, pos: todos.findIndex(([, q]) => q === p) + 1 }));
    const [titulo, recado] = resumo(lista);
    el('final-t').textContent = titulo;
    el('final-m').textContent = recado;
    el('final-coruja').src = PASTA + 'coruja-' + (ganhou ? 'feliz' : 'normal') + '.png';
    const quieto = calmo();
    const casas = lista.map(({ quem, p, pos }, i) => {
      const li = document.createElement('li'), lugar = document.createElement('span'), nome = document.createElement('strong'), m = new Image(16, 16), num = document.createElement('b'), dito = document.createElement('span');
      lugar.className = 'lugar'; lugar.textContent = pos + 'º';
      nome.textContent = quem;
      m.src = PASTA + 'moeda.png'; m.alt = '';
      num.textContent = quieto ? p : 0; num.setAttribute('aria-hidden', 'true');
      dito.className = 'so-leitor'; dito.textContent = p + (p === 1 ? ' ponto' : ' pontos');
      if (quem === 'Você') li.className = 'voce';
      li.style.animationDelay = (lista.length - 1 - i) * 0.4 + 's';
      li.append(lugar, nome, m, num, dito);
      return { li, num, p, i };
    });
    el('final-lista').replaceChildren(...casas.map((c) => c.li));
    el('j-botao').focus({ preventScroll: true });
    final.showModal();
    el('final-t').focus({ preventScroll: true });
    if (quieto) return;
    let passo = 0;
    const conta = setInterval(() => {
      passo++;
      casas.forEach(({ num, p, i }) => { num.textContent = Math.max(0, Math.min(p, passo - 3 - (casas.length - 1 - i) * 5)); });
      if (passo > 25) clearInterval(conta);
    }, 80);
  };
  el('final-x').addEventListener('click', () => final.close());
  el('final-espera').addEventListener('click', () => final.close());
  el('final-novo').addEventListener('click', () => {
    final.close();
    el('j-form').scrollIntoView({ block: 'nearest' });
    el('j-form').requestSubmit();
  });

  const acaba = () => {
    const ganhou = pontos['Você'] > 0 && pontos['Você'] >= Math.max(pontos.Bia, pontos.Caio);
    fase = 'parado'; n = 0; clearInterval(relogio); apaga(); rosto('feliz'); mostrado = null; pinta(30, 30);
    toca(ganhou ? 'vitoria' : 'derrota');
    setTimeout(() => { if (fase === 'parado') poeAltura(0.45); }, 3500);
    el('j-rotulo').textContent = 'Placar final';
    el('j-pergunta').textContent = 'Você fez ' + pontos['Você'] + ' de 9 pontos. Na estreia, os rivais serão pessoas de verdade.';
    el('j-palpite').placeholder = 'Aperte De novo';
    el('j-botao').textContent = 'De novo';
    el('j-botao').disabled = false;
    const a = document.createElement('a');
    a.href = '#lista'; a.textContent = 'Entre na lista de espera';
    el('j-fim').replaceChildren('Quer jogar na estreia? ', a, '.');
    el('j-fim').hidden = false;
    if (window.gtag) gtag('event', 'treino_concluido', { pontos: pontos['Você'] });
    if (final.showModal && !form.contains(document.activeElement)) iris(el('j-coruja'), () => { if (fase === 'parado') revela(ganhou); });
  };
  const bate = () => {
    const agora = Date.now();
    if (fase === 'aberta') {
      const vez = robos.filter(([t]) => t <= agora);
      robos = robos.filter(([t]) => t > agora);
      vez.forEach(([, f]) => f());
    }
    rosto(acertos['Você'] ? 'feliz' : agora % 4200 < 160 ? 'pisca' : 'normal');
    const resta = Math.max(0, fim - agora) / 1000;
    pinta(resta, fase === 'resultado' ? 5 : 30);
    if (resta) return;
    if (fase === 'aberta') fecha(); else if (++n < Q.length) abre(); else acaba();
  };

  el('j-form').addEventListener('submit', (e) => {
    e.preventDefault();
    preparaSom();
    if (fase === 'parado') {
      pontos = { Você: 0, Bia: 0, Caio: 0 };
      deve = false;
      el('j-fim').hidden = true;
      placar(); abre();
      el('jogo').scrollIntoView({ block: 'start' });
      relogio = setInterval(bate, 100);
      if (window.gtag) gtag('event', 'treino_iniciado');
      return;
    }
    const campo = el('j-palpite'), texto = campo.value, g = limpa(texto);
    if (fase !== 'aberta' || !g) return;
    campo.value = ''; ultimo = texto;
    if (acertos['Você']) return;
    const d = falta(g, n);
    if (!d) acerta('Você'); else { fala('Você: ' + texto); toca(d <= 1 ? 'quase' : 'erro'); if (d <= 1) fala('Grok: quase!', true); }
  });
  el('j-palpite').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' && ultimo) { e.preventDefault(); e.target.value = ultimo; }
  });
  const caixa = document.querySelector('.pergunta');
  const alcanca = () => {
    const s = getSelection();
    if (!s.rangeCount) return false;
    const r = s.getRangeAt(0).cloneRange(), c = document.createRange();
    c.selectNodeContents(caixa);
    if (!r.intersectsNode(caixa)) return false;
    if (r.compareBoundaryPoints(Range.START_TO_START, c) < 0) r.setStart(c.startContainer, c.startOffset);
    if (r.compareBoundaryPoints(Range.END_TO_END, c) > 0) r.setEnd(c.endContainer, c.endOffset);
    return r.toString().trim() !== '';
  };
  ['copy', 'cut'].forEach((tipo) => document.addEventListener(tipo, (e) => {
    if (fase !== 'aberta' || e.target.closest?.('input, select') || !alcanca()) return;
    e.preventDefault();
    e.clipboardData.setData('text/plain', Q[n][3]);
    pune('copiar');
  }));
  ['paste', 'drop'].forEach((tipo) => el('j-palpite').addEventListener(tipo, (e) => {
    if (fase !== 'aberta' || preso) return;
    e.preventDefault();
    if (!(e.clipboardData || e.dataTransfer).getData('text/plain')) return;
    const frase = 'eu ia colar, mas a coruja viu';
    e.target.value = frase;
    if (!avisado) fala('Você: ' + frase);
    pune('colar');
  }));
  placar();
})();
