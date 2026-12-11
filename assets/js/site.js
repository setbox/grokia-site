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
  const SONS = ['pergunta', 'relogio', 'tempo', 'acerto', 'ponto', 'moeda', 'quase', 'erro', 'palpite', 'rival', 'vitoria', 'derrota'];
  const sons = {};
  let audio, volume, mudo = false;
  const preparaSom = () => {
    if (!window.AudioContext) return;
    if (audio) { audio.resume(); return; }
    audio = new AudioContext();
    volume = audio.createGain();
    volume.gain.value = mudo ? 0 : 0.7;
    volume.connect(audio.destination);
    SONS.forEach((nome) => {
      sons[nome] = fetch('assets/sounds/' + nome + '.mp3')
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
        .then((b) => audio.decodeAudioData(b))
        .catch(() => null);
    });
  };
  const toca = (nome, espera = 0) => {
    if (!audio || mudo || document.hidden) return;
    const pedido = performance.now();
    sons[nome].then((som) => {
      if (!som || mudo || performance.now() - pedido > 800) return;
      const fonte = audio.createBufferSource();
      fonte.buffer = som;
      fonte.connect(volume);
      fonte.start(audio.currentTime + espera);
    });
  };
  el('j-som').hidden = !window.AudioContext;
  el('j-som').addEventListener('click', () => {
    mudo = !mudo;
    if (volume) volume.gain.value = mudo ? 0 : 0.7;
    el('j-som').textContent = mudo ? 'Ligar som' : 'Desligar som';
  });

  const Q = [
    ['Qual é o maior planeta do Sistema Solar?', ['Júpiter'], ['Saturno', 'Netuno']],
    ['Que ave é símbolo da sabedoria?', ['Coruja'], ['Águia', 'Pavão']],
    ['Quem escreveu Dom Casmurro?', ['Machado de Assis', 'Machado'], ['José de Alencar', 'Eça de Queirós']],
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
  const falta = (palpite, n) => Math.min(...Q[n][1].map((r) => {
    const x = limpa(r), tol = x.length >= 10 ? 2 : x.length >= 5 ? 1 : 0;
    return Math.max(0, dist(palpite, x) - tol);
  }));

  let fase = 'parado', n = 0, fim = 0, primeiro = 0, acertos = {}, robos = [], ultimo = '', mostrado, olhos, relogio;
  let pontos = { Você: 0, Bia: 0, Caio: 0 };
  const blocos = Array.from({ length: 30 }, (_, i) => {
    const a = (i / 30) * Math.PI * 2 - Math.PI / 2, b = document.createElement('i');
    b.style.left = Math.round((94 + 84 * Math.cos(a)) / 4) * 4 + 'px';
    b.style.top = Math.round((94 + 84 * Math.sin(a)) / 4) * 4 + 'px';
    el('j-blocos').append(b);
    return b;
  });

  const fala = (texto, ok) => {
    const li = document.createElement('li');
    li.textContent = texto;
    if (ok) li.className = 'ok';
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
    if (fase === 'aberta' && s >= 1 && s <= 5 && !acertos['Você']) toca('relogio');
    const off = 30 - Math.round((s / total) * 30);
    blocos.forEach((b, i) => b.classList.toggle('off', i < off));
    el('j-num').parentElement.classList.toggle('quente', s <= 5 && fase === 'aberta');
  };
  const festa = (g) => {
    el('j-mais').textContent = '+' + g;
    el('j-moedas').replaceChildren(...Array.from({ length: 8 }, (_, i) => {
      const m = new Image(16, 16);
      m.src = PASTA + 'moeda.png'; m.alt = ''; m.className = 'moeda';
      m.style.setProperty('--x', (i - 3.5) * 24 + 'px');
      m.style.animationDelay = i * 0.07 + 's';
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
    if (quem === 'Você') { festa(g); el('j-palpite').placeholder = 'Você já acertou'; toca(g === 3 ? 'acerto' : 'ponto'); for (let i = 0; i < g; i++) toca('moeda', 0.35 + i * 0.12); } else toca('rival');
    fala(quem + ' acertou! +' + g, true);
    placar();
    if (Object.keys(acertos).length === 3) fecha();
  };
  const abre = () => {
    fase = 'aberta'; primeiro = 0; acertos = {}; fim = Date.now() + 30000; mostrado = null;
    apaga();
    toca('pergunta');
    el('j-log').replaceChildren();
    el('j-rotulo').textContent = 'Pergunta ' + (n + 1) + ' de ' + Q.length;
    el('j-pergunta').textContent = Q[n][0];
    el('j-palpite').disabled = false;
    el('j-palpite').value = '';
    el('j-palpite').placeholder = 'Sua resposta';
    el('j-palpite').focus({ preventScroll: true });
    el('j-botao').textContent = 'Enviar';
    el('j-botao').disabled = false;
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
    el('j-palpite').placeholder = n + 1 < Q.length ? 'Próxima pergunta já vem' : 'Fim do treino';
    el('j-botao').disabled = true;
  };
  const acaba = () => {
    fase = 'parado'; n = 0; clearInterval(relogio); apaga(); rosto('feliz'); mostrado = null; pinta(30, 30);
    toca(pontos['Você'] && pontos['Você'] >= Math.max(pontos.Bia, pontos.Caio) ? 'vitoria' : 'derrota');
    el('j-rotulo').textContent = 'Placar final';
    el('j-pergunta').textContent = 'Você fez ' + pontos['Você'] + ' de 9 pontos. Na estreia, os rivais serão de verdade.';
    el('j-palpite').placeholder = 'Aperte De novo';
    el('j-botao').textContent = 'De novo';
    el('j-botao').disabled = false;
    const a = document.createElement('a');
    a.href = '#lista'; a.textContent = 'Entre na lista de espera';
    el('j-fim').replaceChildren('Quer jogar na estreia? ', a, '.');
    el('j-fim').hidden = false;
    if (window.gtag) gtag('event', 'treino_concluido', { pontos: pontos['Você'] });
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
      el('j-fim').hidden = true;
      placar(); abre();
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
  placar();
})();
