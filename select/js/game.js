{
  ('use strict');
  /* ダブルクリックで開いた時は js/assets.js に入れた絵と音を、Live Server の時は a/ の中身を使う */
  const asset = (p) => (window.ASSETS && window.ASSETS[p]) || p;
  const getFile = async (p) => {
    const d = window.ASSETS && window.ASSETS[p];
    if (!d) return (await fetch(p)).arrayBuffer();
    return Uint8Array.from(atob(d.slice(d.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer;
  };
  const $ = (i) => document.getElementById(i),
    cv = $('cv'),
    g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  const R = Math.round,
    sin = Math.sin,
    PI = Math.PI,
    cl = (v, a, z) => Math.max(a, Math.min(z, v)),
    rnd = (a, z) => a + Math.random() * (z - a),
    pick = (a) => a[(Math.random() * a.length) | 0];
  /* 指で遊んでいるか（スマホ・タブレット） */
  const TOUCH = matchMedia('(pointer: coarse)').matches;
  const BG = {
    road: 'road.jpg',
    shop: 'shop.png',
    blur: 'blur.png',
    farm: 'farm.png',
    train: 'train.png',
    stand: 'stand.png',
    heaven: 'heaven.png',
    earth: 'earth.png',
  };
  /* ---------- 音（チームの効果音フォルダの全27点） ---------- */
  const SE =
    'walk door basket can drink brake punch fall light rebirth sp1 sp2 sp5 sp6 heavenly neigh gauge fanfare gate whip param up down harpup harpdown flute heal'.split(
      ' ',
    );
  let ac,
    mg,
    mute = false;
  const buf = {},
    live = new Set();
  function aud() {
    if (ac) {
      ac.state != 'running' && ac.resume().catch(() => {});
      return;
    }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      mg = ac.createGain();
      mg.gain.value = mute ? 0 : 0.8;
      mg.connect(ac.destination);
      for (const n of SE) load(n);
    } catch (e) {}
  }
  const load = (n) =>
    buf[n] ||
    (buf[n] = getFile('a/' + n + '.mp3')
      .then((b) => ac.decodeAudioData(b))
      .catch(() => null));
  async function se(n, o = {}) {
    used.add(n);
    if (!ac || fast) return;
    const t0 = performance.now(),
      b = await load(n);
    if (!b || performance.now() - t0 > 1500) return;
    const s = ac.createBufferSource(),
      q = ac.createGain();
    s.buffer = b;
    s.loop = !!o.loop;
    s.playbackRate.value = o.rate || 1;
    q.gain.value = o.vol ?? 0.8;
    s.connect(q);
    q.connect(mg);
    s.start(0, o.at || 0);
    if (o.len) {
      q.gain.setTargetAtTime(0, ac.currentTime + o.len, 0.05);
      s.stop(ac.currentTime + o.len + 0.4);
    }
    const h = {
      n,
      stop() {
        try {
          q.gain.setTargetAtTime(0, ac.currentTime, 0.08);
          s.stop(ac.currentTime + 0.4);
        } catch (e) {}
        live.delete(h);
      },
    };
    live.add(h);
    s.onended = () => live.delete(h);
    return h;
  }
  const hush = (n) => {
    for (const h of [...live]) if (!n || h.n == n) h.stop();
  };
  const used = new Set();
  /* BGM（FreePD・CC0）と、信号の電子音 */
  let now = '',
    cur = null;
  async function bgm(n, vol = 0.5) {
    if (now == n) return;
    now = n;
    if (cur) {
      const c = cur;
      cur = null;
      try {
        c.q.gain.setTargetAtTime(0, ac.currentTime, 0.25);
        c.s.stop(ac.currentTime + 1.5);
      } catch (e) {}
    }
    if (!n || !ac) return;
    let b;
    try {
      b = await ac.decodeAudioData(await getFile('a/m_' + n + '.mp3'));
    } catch (e) {
      return;
    }
    if (now != n || cur) return;
    const s = ac.createBufferSource(),
      q = ac.createGain();
    s.buffer = b;
    s.loop = true;
    q.gain.value = vol;
    s.connect(q);
    q.connect(mg);
    s.start();
    cur = { s, q, n };
  }
  function beep(f, d) {
    if (!ac || fast) return;
    const t = ac.currentTime,
      o = ac.createOscillator(),
      q = ac.createGain();
    o.type = 'square';
    o.frequency.value = f;
    q.gain.setValueAtTime(0.16, t);
    q.gain.setValueAtTime(0.16, t + d - 0.02);
    q.gain.linearRampToValueAtTime(0, t + d);
    o.connect(q);
    q.connect(mg);
    o.start(t);
    o.stop(t + d);
  }
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    (document.hidden ? ac.suspend() : ac.resume()).catch(() => {});
  });
  $('mute').onclick = () => {
    aud();
    mute = !mute;
    if (mg) mg.gain.value = mute ? 0 : 0.8;
    $('mute').textContent = mute ? '音 切' : '音 入';
  };
  if (TOUCH && document.fullscreenEnabled) {
    const b = $('full');
    b.style.display = 'block';
    b.onclick = async () => {
      try {
        if (document.fullscreenElement) return void (await document.exitFullscreen());
        await document.documentElement.requestFullscreen();
        await screen.orientation.lock('landscape');
      } catch (e) {}
    };
    document.addEventListener('fullscreenchange', () => {
      b.textContent = document.fullscreenElement ? '全画面をやめる' : '全画面';
    });
  }
  /* ---------- 基本 ---------- */
  let fast = false,
    speed = 1,
    tasks = [];
  $('skip').onclick = () => {
    fast = !fast;
    $('skip').classList.toggle('on', fast);
    if (fast && click) click();
  };
  const unskip = () => {
    fast = false;
    $('skip').classList.remove('on');
  };
  const wait = (s) => new Promise((f) => tasks.push({ t: fast ? 0 : s, f }));
  let click = null,
    hold = false,
    press = 0,
    steer = 0;
  const down = () => {
      aud();
      if (!hold) press++;
      hold = true;
    },
    up = () => (hold = false);
  addEventListener('pointerdown', (e) => {
    aud();
    if (e.target.closest('button,a')) return;
    if (click) click();
    else {
      fingers.add(e.pointerId);
      hold = false;
      down();
    }
  });
  const fingers = new Set(),
    lift = (e) => {
      fingers.delete(e.pointerId);
      if (!fingers.size) up();
    };
  addEventListener('pointerup', lift);
  /* iPhone は、指を離した時にしか音を出し始められない */
  for (const n of ['touchend', 'click']) addEventListener(n, aud);
  addEventListener('pointercancel', lift);
  addEventListener('blur', up);
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    if ($('xroot').classList.contains('on')) return;
    if (scene && (e.code == 'ArrowUp' || e.code == 'ArrowDown')) {
      e.preventDefault();
      aud();
      if (!e.repeat) steer = e.code == 'ArrowUp' ? -1 : 1;
      return;
    }
    if (/^[1-5]$/.test(e.key) && getComputedStyle($('cho')).display != 'none') {
      $('cho').querySelectorAll('button')[e.key - 1]?.click();
      return;
    }
    if (!['Space', 'Enter', 'ArrowRight'].includes(e.code)) return;
    if (e.target.tagName == 'BUTTON' && e.code != 'ArrowRight' && !scene) return;
    e.preventDefault();
    if (e.repeat) return;
    if (click) click();
    else down();
  });
  addEventListener('keyup', (e) => {
    if (['Space', 'Enter', 'ArrowRight'].includes(e.code)) up();
  });
  const show = (i, v = 'block') => ($(i).style.display = v),
    hide = (i) => ($(i).style.display = 'none');
  const bg = (n, night) => {
    $('bg').style.backgroundImage = n ? `url(a/${BG[n]})` : 'none';
    $('bg').className = night ? 'night' : '';
    where = n;
    dim = !!night;
  };
  const veil = async (v, s = 0.5) => {
    $('veil').style.opacity = v;
    await wait(s);
  };
  const to = async (n, night) => {
    hide('box');
    await veil(1);
    bg(n, night);
    fgs();
    await veil(0);
  };
  /* 立ち絵：うま.jpg を配色と大きさを変えて使い回す */
  let cast = [],
    face = '',
    where = '',
    dim = false;
  const fgs = (...a) => {
    cast = a.map((x) => x[0]);
    face = '';
    $('fg').innerHTML = '';
    $('stage').classList.remove('por');
    if (cast.length) win(cast[0], a[0][3]);
  };
  const win = (c) => {
    if (face == c || !cast.includes(c)) return;
    face = c;
    const young = cast.includes('red') && c == 'bay';
    $('fg').innerHTML =
      `<div class="win${dim ? ' night' : ''}"><u style="background-image:url(a/${BG[where] || BG.farm})"></u><img alt="" src="${tint[c]}" style="${young ? 'transform:scaleX(-1)' : ''}"></div>`;
    $('stage').classList.add('por');
  };
  const giant = () => {
    fgs();
    const m = new Image();
    m.src = tint.red;
    m.alt = '';
    m.style.cssText = 'width:70%;left:30%;bottom:-12cqw';
    $('fg').append(m);
  };
  const plain = ['いいえ', 'はい'];
  const say = async (s) => {
    const i = s.indexOf('|'),
      n = i > 0 ? s.slice(0, i) : '',
      t = s.slice(i + 1);
    show('box');
    if (n == '母') win('red');
    else if (n == '主人公') win('bay');
    $('name').textContent = n ? `［${n}］` : '';
    $('name').className =
      n == '主人公'
        ? 'me'
        : n == '母'
          ? 'mom'
          : ['ジョッキー', '調教師', '馬主', '育成牧場のスタッフ'].includes(n)
            ? 'crew'
            : '';
    $('txt').textContent = '';
    hide('next');
    let k = 0,
      done = false;
    if (fast) {
      $('txt').textContent = t;
      await wait(0);
      return;
    }
    await new Promise((f) => {
      click = () => {
        if (k < t.length) k = t.length;
        else {
          click = null;
          f();
        }
      };
      const tk = (dt) => {
        if (fast) {
          click = null;
          f();
          return true;
        }
        if (k < t.length) {
          k = Math.min(t.length, k + dt * 45);
          $('txt').textContent = t.slice(0, Math.ceil(k));
        } else if (!done) {
          done = true;
          $('txt').textContent = t;
          show('next');
        }
        return click == null;
      };
      ticks.push(tk);
    });
  };
  let ticks = [];
  const talk = async (...a) => {
    for (const x of a) typeof x == 'string' ? await say(x) : await x();
  };
  const choose = (...o) =>
    new Promise((f) => {
      unskip();
      const q = $('txt').textContent;
      hide('box');
      $('cho').innerHTML = '';
      if (q) {
        const h = document.createElement('p');
        h.textContent = q;
        $('cho').append(h);
      }
      show('cho', 'flex');
      $('stage').classList.add('sel');
      o.forEach((t, i) => {
        const b = document.createElement('button');
        b.className = 'w' + (i + 1);
        b.innerHTML = `<b>${i + 1}</b><span></span>`;
        const [q1, q2] = t.split('｜');
        b.lastChild.textContent = q1;
        if (q2) {
          const m = document.createElement('small');
          m.textContent = q2;
          b.lastChild.append(m);
        }
        b.onclick = (e) => {
          e.stopPropagation();
          hide('cho');
          $('stage').classList.remove('sel');
          f(i);
        };
        $('cho').append(b);
      });
    });
  const panel = (html, bgn, c = '') => {
    $('pan').innerHTML = html;
    $('pan').className = c;
    $('pan').style.background = bgn ? `#000 url(a/${BG[bgn]}) center/cover` : '';
    show('pan', 'flex');
    return new Promise((f) =>
      $('pan')
        .querySelectorAll('button')
        .forEach(
          (b, i) =>
            (b.onclick = () => {
              aud();
              f(i);
            }),
        ),
    );
  };
  /* ---------- 記録 ---------- */
  /* 実績：[名前, 内容, トロフィー（0銅 1銀 2金 3プラチナ）, まだ取っていない時のヒント] */
  const ACH = [
    ['定時の向こう側', '成人し、社畜になった', 0, '人間の人生を、終える'],
    ['やればできる子', '未勝利を脱出した', 0, '初めての１着をとる'],
    ['てっぺんの景色', 'G1を制覇した', 2, 'G1レースで、１着をとる'],
    ['銅像、建ちます', '顕彰馬（伝説の馬）になった', 2, 'G1レースで、１着をとる'],
    ['残業にくらべれば', '痛みに耐えて加速した', 0, '最後の直線で、連打する'],
    ['ちょうどいい席', '絶好位から初勝利を狙った', 0, '３番手の絶好位を狙う'],
    ['遅刻ですが、なにか？', '出遅れから巻き返した', 1, '出遅れても、５着以内に入る'],
    ['先生、見てました？', '調教で満点をとった', 1, '調教で、満点をとる'],
    ['どうやってここまで？', '人間の環境から脱出した', 1, '牧場から、逃げ切る'],
    ['朝礼より早いお迎え', 'カウントダウンが０になった', 0, '脱出で、時間切れになる'],
    ['三割引では動かない', '半額弁当を食べた', 1, 'いつもの店で、あれを食べる'],
    ['お先に失礼します', '定時で帰った', 2, '本当の結末を見る'],
    ['期待の新人', 'デビュー戦で勝った', 1, '最初のレースで勝つ'],
    ['負け方を知らない', '一度も負けずにG1を勝った', 2, '負けなしで、頂点に立つ'],
    ['フライングではない', '好スタートを切った', 0, '青信号と同時に、押す'],
    ['指、生きてる？', '直線で40回連打した', 1, '指がつるほど、連打する'],
    ['四度目の正直', '三回負けてから勝った', 1, '負けても、あきらめない'],
    ['完走した感想', '最下位でも最後まで走った', 0, '１６着になる'],
    ['働き方改革', '田中を定時で帰らせた', 0, '誰かを、早く帰らせる'],
    ['みんな、それにする', '門で「1234」を押した', 0, 'よくある暗証番号を、試す'],
    ['罠だと知っていた', 'ニンジンにつられた', 0, 'あやしいニンジンを、食べる'],
    ['字は読めるのに', '「さわるな」にさわった', 0, '注意書きを、無視する'],
    ['機密情報の持ち出し', '処分リストをくわえた', 0, '事務室の書類を、持ち出す'],
    ['残業仲間', 'サービスザンギョウと逃げた', 0, 'となりの馬に、声をかける'],
    ['前世で練習した？', '一度も失敗せずに逃げ切った', 2, '一回目で、逃げ切る'],
    ['終電に間に合うペース', '90秒以内に逃げ切った', 1, '急いで、逃げ切る'],
    ['意志が固い', '半額弁当を二度も見送った', 0, 'やっぱり、今日はいいや'],
    ['全ルート下見ずみ', '五つの結末を全部見た', 2, '結末の一覧を、うめる'],
    ['理由、いりますか？', '図鑑を全部うめた', 2, '「いらない理由」を、全部集める'],
    ['有給、全部使いました', 'ほかの実績を全部とった', 3, 'ほかの実績を、全部とる'],
  ];
  /* 結末の一覧：[見出し, 結末, 行き方のヒント] */
  const ENDS = [
    ['GOOD END', '種牡馬になって、大往生した', 'G1レースで、１着をとる。'],
    ['BAD END', '人間によって処分された', '脱出で、時間切れになる。'],
    ['BAD END', '逃げ切ったが、捕まった', '逃げ切ったあと、行けるところまで走る。'],
    ['HALF PRICE END', '半額で、買い取られた', '逃げ切ったあと、人間のころの店に寄る。'],
    ['TRUE END', '毎日、定時で帰った', '一頭で逃げない。紙を一枚、持っていく。帰れない人に気づく。'],
  ];
  /* 図鑑：[名前, 状態, 理由, 人間の事情, 見つけ方] */
  const ZU = [
    ['テイジデカエリタイ（馬）', '走行：正常　健康：良好', '１着をとれなかった', '馬を一頭あずけると、毎月お金がかかる。\n勝てない馬のぶんも、誰かが払わなければいけない。', '処分が決まる'],
    ['テイジデカエリタイ（G1出走馬）', '脚にけが', 'G1を勝てず、脚もいためた', '種牡馬になれるのは、ほんのひとにぎり。\n席の数は、決まっている。', 'G1レースで負ける'],
    ['ハンガクシール（馬）', '健康：良好　性格：おだやか', '買い手がつかなかった', '値段を下げても、置く場所のない人には買えない。', '空っぽの馬房をのぞく'],
    ['サービスザンギョウ（馬）', '脚にけが', 'もう、速く走れない', '治るのを待つあいだも、馬房はひとつ埋まる。', 'となりの馬と話す'],
    ['ゲツヨウノアサ（馬）', '元気すぎる', '人を乗せるのを、いやがる', 'おとなしくないと、引退したあとの仕事が見つかりにくい。', '事務室の書類を読む'],
    ['キュウリョウビマエ（馬）', '健康：良好', 'あずけるお金が、続かなかった', '引き取りたい人はいた。\nでも、馬は二十年以上生きる。', '事務室の書類を読む'],
    ['ひな（卵用の鶏・オス）', '生まれた日　健康：良好', '卵を産まない', '卵を買う人は、なるべく安いほうを選ぶ。\n前世の僕も、そうだった。', '転生をくり返す'],
    ['めんどり（卵用の鶏）', '一歳半　健康：良好', '卵を産む数が、減った', 'エサ代は、産んでも産まなくても同じだけかかる。', '転生をくり返す'],
    ['ラット（実験用）', '健康：良好', '実験が、終わった', 'その実験でできた薬を、前世の僕も飲んでいたかもしれない。', '転生をくり返す'],
    ['犬（ペット）', '元気　人が好き', '引っ越し先で、飼えない', '急な転勤で、あずけ先を探す時間がなかった。', '転生をくり返す'],
    ['猫（ペット）', '元気', '飼い主が、入院した', '一人暮らしで、頼れる人がいなかった。', '転生をくり返す'],
    ['猫たち（多頭飼育）', '何匹いるか、分からない', '増えすぎた', '最初は、二匹だった。\n手術をするのが、かわいそうだと思っていた。', '転生をくり返す'],
    ['会社員（人間・オス・26歳）', '働ける', '（空欄）', '代わりの人は、三日で見つかった。', 'ほかを全部見つける'],
  ];
  /* セーブできる章の名前 */
  const CHAP = {
    reborn: '転生と牧場',
    debut: 'デビュー戦',
    maiden1: '未勝利戦',
    maiden2: '次の未勝利戦',
    class1: '一勝クラス',
    glory: 'G1レース',
    doom: '死のカウントダウン',
  };
  /* sv：a 実績　e 見た結末　z 図鑑　s セーブ */
  let sv = { a: [], n: 0, e: [], z: [], s: null };
  try {
    sv = Object.assign(sv, JSON.parse(localStorage.getItem('select-v2') || '{}'));
  } catch (e) {}
  const G = {};
  const fresh = () =>
    Object.assign(G, { fr: 70, hp: 300, mt: 100, sp: 60, got: [], late: 0, wins: 0, star: 0, lose: 0, row: 0 });
  fresh();
  /* 初めて取った実績は、画面の上に一つずつ順番に出す */
  const line = [];
  const toast = (t, k, cup) => {
    if (t) line.push([t, k, cup]);
    const box = $('toasts');
    if (!line.length || box.firstChild) return;
    const e = document.createElement('div');
    e.className = 'toast';
    const [x, y, c] = line.shift();
    e.innerHTML = '<b></b><span></span>';
    if (c != null) {
      e.classList.add('got');
      e.insertAdjacentHTML('afterbegin', `<i class="cup c${c}"></i>`);
    }
    e.querySelector('b').textContent = y;
    e.lastChild.textContent = x;
    box.append(e);
    setTimeout(() => {
      e.remove();
      toast();
    }, 2100);
  };
  const store = () => {
    try {
      localStorage.setItem('select-v2', JSON.stringify(sv));
    } catch (e) {}
  };
  /* 章のはじめで、自動で保存する */
  const save = (k) => {
    sv.s = { k, g: JSON.parse(JSON.stringify(G)) };
    store();
    toast(CHAP[k], 'セーブ');
  };
  /* 図鑑に書きこむ */
  const zu = (...l) => {
    for (const i of l) {
      if (sv.z.includes(i)) continue;
      sv.z.push(i);
      toast(ZU[i][0], '図鑑');
    }
    if (sv.z.length == ZU.length - 1 && !sv.z.includes(12)) {
      sv.z.push(12);
      toast(ZU[12][0], '図鑑');
      ach(28);
    }
    store();
  };
  const ach = (i) => {
    if (!G.got.includes(i)) G.got.push(i);
    if (!sv.a.includes(i)) {
      sv.a.push(i);
      toast(ACH[i][0], '実績を解除しました', ACH[i][2]);
      if (sv.a.length == ACH.length - 1 && i != 29) ach(29);
      try {
        localStorage.setItem('select-v2', JSON.stringify(sv));
      } catch (e) {}
    }
  };
  const seen = (i) => {
    if (sv.e.includes(i)) return;
    sv.e.push(i);
    if (sv.e.length == ENDS.length) ach(27);
    try {
      localStorage.setItem('select-v2', JSON.stringify(sv));
    } catch (e) {}
  };
  const gset = () => {
    $('gv').textContent = G.fr;
    $('gb').innerHTML = Array.from(
      { length: 10 },
      (_, i) => `<s class="${i < Math.ceil(G.fr / 10) ? 'on' : ''}"></s>`,
    ).join('');
    $('gauge').className = 'pl' + (G.fr <= 20 ? ' red' : G.fr < 50 ? ' mid' : '');
  };
  const gau = async (v) => {
    const o = G.fr;
    G.fr = cl(v, 0, 100);
    show('gauge');
    gset();
    const d = G.fr - o;
    if (d > 0) se(d >= 15 ? 'harpup' : d >= 10 ? 'heal' : 'up');
    else if (d < 0) se(d <= -20 ? 'harpdown' : 'down');
    await wait(0.7);
    await say(`人間友好度ゲージ：${o} → ${G.fr}　（${d > 0 ? '上昇' : '減少'}）`);
  };
  const stat = () => {
    show('stat');
    $('stat').textContent = `体力 ${G.hp} / メンタル ${G.mt} / 素早さ ${G.sp}`;
  };
  /* ---------- 画像の準備 ---------- */
  const tint = {},
    spr = {},
    im = {};
  const img = (s) =>
    new Promise((f, j) => {
      const m = new Image();
      m.onload = () => f(m);
      m.onerror = j;
      m.src = asset(s);
    });
  const mk = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  const PAL = {
    bay: [1, 1, 1, 0],
    dark: [0.55, 0.5, 0.55, 0],
    black: [0.42, 0.45, 0.6, 0.75],
    grey: [1.25, 1.25, 1.3, 0.95],
    cream: [1.3, 1.35, 1.2, 0.35],
    red: [0.82, 0.72, 0.6, 0.1],
  };
  function recolor(src, [a, b, c, d]) {
    const e = mk(src.width, src.height),
      x = e.getContext('2d');
    x.drawImage(src, 0, 0);
    const q = x.getImageData(0, 0, e.width, e.height),
      D = q.data;
    for (let i = 0; i < D.length; i += 4) {
      const r = D[i],
        v = D[i + 1],
        w = D[i + 2];
      if (!D[i + 3] || (r > 225 && v > 220)) continue;
      const l = r * 0.4 + v * 0.4 + w * 0.2;
      D[i] = Math.min(255, (r + (l - r) * d) * a);
      D[i + 1] = Math.min(255, (v + (l - v) * d) * b);
      D[i + 2] = Math.min(255, (w + (l - w) * d) * c);
    }
    x.putImageData(q, 0, 0);
    return e;
  }
  const DIG = ['757', '262', '717', '717', '557', '747', '747', '711', '757', '757'],
    D5 = [
      [7, 5, 5, 5, 7],
      [2, 6, 2, 2, 7],
      [7, 1, 7, 4, 7],
      [7, 1, 7, 1, 7],
      [5, 5, 7, 1, 1],
      [7, 4, 7, 1, 7],
      [7, 4, 7, 5, 7],
      [7, 1, 2, 2, 2],
      [7, 5, 7, 5, 7],
      [7, 5, 7, 1, 7],
    ];
  async function prep() {
    for (const k of ['stand', 'train', 'farm']) im[k] = await img('a/' + BG[k]);
    for (const k of ['uma', 'coat', 'jk', 'jkme', 'sgate', 'sdoor', 'starter'])
      im[k] = await img('a/' + k + '.png');
    im.pano = PANO();
    const h = await img('a/horse.png');
    for (const k in PAL) {
      const e = recolor(h, PAL[k]);
      tint[k] = e.toDataURL();
    }
  }
  /* ---------- 操作パートの共通 ---------- */
  let scene = null;
  const hudEl = [];
  const add = (id, html = '') => {
    const e = document.createElement('div');
    e.id = id;
    e.innerHTML = html;
    $('hud').append(e);
    hudEl.push(e);
    return e;
  };
  const clearHud = () => {
    hudEl.splice(0).forEach((e) => e.remove());
  };
  const op = async (t, ...l) => {
    unskip();
    hide('box');
    await panel(
      `<h2 class="pl">${t}</h2><div class="sheet${l.length > 9 ? ' sm' : ''}" style="text-align:center">${l.map((x) => `<p>${x}</p>`).join('')}</div><button class="go">はじめる</button>`,
    );
    hide('pan');
    $('stage').classList.add('play');
    press = 0;
    hold = false;
  };
  const run = (s) =>
    new Promise((f) => {
      scene = {
        ...s,
        end: (v) => {
          scene = null;
          g.clearRect(0, 0, 320, 180);
          clearHud();
          $('stage').classList.remove('play');
          f(v);
        },
      };
    });
  /* ---------- 調教 ---------- */
  async function training() {
    bgm('farm');
    await to('train');
    stat();
    show('gauge');
    gset();
    await talk('トレーニングの時間だ。何を鍛えよう。');
    const k = await choose(
      `素早さを鍛える（今 ${G.sp}）｜加速したときの、最高速度が上がる`,
      `体力をつける（今 ${G.hp}）｜長く加速できるようになる`,
      `メンタルを鍛える（今 ${G.mt}）｜他の馬に寄せられても、あせらなくなる`,
    );
    hide('box');
    const T = ['素早さの調教', '体力の調教', 'メンタルの調教'][k];
    await op(
      T,
      ...[
        ['６秒間、とにかく連打！', '速く押すほど、素早さが上がります。'],
        ['長押しで加速、離すと減速。', '印を、緑の枠の中に保ち続けよう。'],
        ['赤い印が緑の枠に入った瞬間に押そう。', 'チャンスは３回です。'],
      ][k],
    );
    let t = 0,
      ph = 0,
      s = 0,
      n = 0,
      v = 0.3,
      c = 0.5,
      nd = 0,
      flash = '',
      ft = 0;
    const m = add('msg'),
      h = add('hint', ['連打！', '長押しで加速　離すと減速', '枠に入ったら押す'][k]);
    m.className = h.className = 'pl';
    m.style.top = '14%';
    hide('stat');
    press = 0;
    let cd = 3.2,
      cn = 4;
    const ce = add('goal');
    ce.className = 'pl cdn';
    const score = await run({
      up(dt) {
        if (cd > 0) {
          cd -= dt;
          press = 0;
          const k = Math.ceil(cd / 0.8);
          if (k < cn && k > 0 && k < 4) {
            cn = k;
            ce.textContent = k;
            beep(880, 0.14);
          }
          m.textContent = 'よーい……';
          if (cd > 0) return;
          ce.textContent = 'GO！';
          beep(1760, 0.5);
          setTimeout(() => ce.remove(), 600);
        }
        t += dt;
        ft -= dt;
        if (ft < 0) flash = '';
        ph += dt * (k ? 1.6 + v : 1 + Math.min(2.4, (n / t) * 0.3));
        if (k == 0) {
          if (press) {
            n += press;
            press = 0;
          }
          s = Math.min(1, n / 36);
          m.textContent = `${n} 回　残り ${Math.max(0, 6 - t).toFixed(1)}`;
          if (t > 6) this.end(s);
        } else if (k == 1) {
          press = 0;
          v = cl(v + (hold ? 0.62 : -0.5) * dt, 0, 1);
          c = 0.5 + 0.27 * sin(t * 0.95) + 0.08 * sin(t * 2.3);
          if (Math.abs(v - c) < 0.12) s += dt / 8;
          m.textContent = `残り ${Math.max(0, 8 - t).toFixed(1)}`;
          if (t > 8) this.end(Math.min(1, s * 1.12));
        } else {
          nd = (sin(t * (2.6 + n * 0.7)) + 1) / 2;
          m.textContent = flash || `あと ${3 - n} 回`;
          if (n >= 3) press = 0;
          if (press) {
            press = 0;
            const d = Math.abs(nd - 0.5);
            const q = d < 0.07 ? 1 : d < 0.17 ? 0.6 : 0.1;
            s += q / 3;
            n++;
            flash = q == 1 ? '完璧！' : q > 0.5 ? 'おしい！' : 'ずれた……';
            ft = 0.6;
            se(q == 1 ? 'up' : q > 0.5 ? 'light' : 'flute', { vol: 0.6 });
          }
          if (n >= 3 && ft < 0) this.end(s);
        }
      },
      draw() {
        g.clearRect(0, 0, 320, 180);
        const f = cd > 0 ? 12 : ((ph * 12) | 0) % 12;
        g.drawImage(im.uma, (cd > 0 ? 0 : 16 + f) * 144, 0, 144, 92, 92, 68, 144, 92);
        g.drawImage(im.jk, f * 144, 6 * 92, 144, 92, 92, 68, 144, 92);
        g.fillStyle = '#fff';
        g.fillRect(158 + ZK[f][0] - 7, 150 - ZK[f][1], 17, 11);
        digs(7, 158 + ZK[f][0] - 3, 150 - ZK[f][1], '#111', 2);
        if (k) {
          g.fillStyle = '#fff';
          g.fillRect(46, 62, 228, 20);
          g.fillStyle = '#111';
          g.fillRect(48, 64, 224, 16);
          g.fillStyle = '#58d23a';
          const w = k == 1 ? 53 : 30,
            x = k == 1 ? c : 0.5;
          g.fillRect(R(52 + x * 216 - w / 2), 66, w, 12);
          g.fillStyle = '#fff';
          g.fillRect(R(52 + (k == 1 ? v : nd) * 216) - 4, 59, 8, 26);
          g.fillStyle = '#e60505';
          g.fillRect(R(52 + (k == 1 ? v : nd) * 216) - 3, 60, 6, 24);
        } else {
          g.fillStyle = '#fff';
          g.fillRect(46, 62, 228, 20);
          g.fillStyle = '#111';
          g.fillRect(48, 64, 224, 16);
          g.fillStyle = '#58d23a';
          g.fillRect(50, 66, R(220 * s), 12);
        }
      },
    });
    const up = R([18, 70, 34][k] * (0.25 + 0.75 * score)),
      key = ['sp', 'hp', 'mt'][k],
      nm = ['素早さ', '体力', 'メンタル'][k];
    G[key] += up;
    stat();
    se('param');
    if (score > 0.93) {
      ach(7);
      se('sp5');
    }
    fgs(['bay', 32, 60]);
    await talk(
      `${score > 0.93 ? '文句なしの出来だ！　' : score > 0.6 ? 'いい調教ができた。　' : '少しきつかったが、やりきった。　'}${nm}が ${up} 上がった！`,
    );
  }
  /* ---------- レース ---------- */
  const TAC = {
    front: { n: '逃げ', d: '序盤が速く、前がふさがらない。最後の直線は伸びにくい' },
    wait: { n: '様子見', d: '前に馬がいる時に離すと、体力が大きく戻る' },
    late: { n: '出遅れ', d: '大きく遅れる。走りきれば、メンタルが少し育つ', late: 0.7, gain: 15 },
    last: { n: '追いこみ', d: '道中は遅い。最後の直線で、一気に伸びる' },
    fear: { n: '萎縮', d: '何度もあせって体力を失う。走りきれば、メンタルが大きく育つ', late: 0.35, gain: 30 },
    outer: { n: 'まくり', d: '加速が速い。体力の減りも速い' },
    good: { n: '絶好位', d: '２〜５番手にいる間、体力が２倍で戻る' },
    read: { n: '展開読み', d: '寄せられる場所が分かるので、あせらない' },
  };
  const tac = async (...l) => {
    const i = await choose(...l.map(([t, k]) => t + '｜' + TAC[k].d));
    return l[i][1];
  };
  const NAMES =
    'カイギナガイ,ムチャブリ,ホウレンソウ,ジョウシノキゲン,ハンコクダサイ,ゲツヨウノアサ,テイジデカエリタイ,マンインデンシャ,サービスザンギョウ,ネボウシマシタ,アトデヤリマス,キュウリョウビマエ,ハンガクシール,トリアエズビール,サイシュウデンシャ,ユウキュウショウカ'.split(
      ',',
    );
  const GAG = {
    サービスザンギョウ: 'サービスザンギョウが止まらない！ サービスザンギョウが止まらない！',
    カイギナガイ: 'カイギナガイ、まだ続いている！ 終わる気配がない！',
    ムチャブリ: 'ムチャブリ、ここで来た！ 急に来た！',
    ジョウシノキゲン: 'ジョウシノキゲン、急に変わった！ 周りが離れていく！',
    ホウレンソウ: 'ホウレンソウ、遅れている！ もっと早く言ってほしい！',
    ハンコクダサイ: 'ハンコクダサイ、ここで足止めだ！',
    ゲツヨウノアサ: 'ゲツヨウノアサ、今週も来てしまった！',
    マンインデンシャ: 'マンインデンシャ、馬群の中で身動きがとれない！',
    ネボウシマシタ: 'ネボウシマシタ、あわてて上がってきた！',
    アトデヤリマス: 'アトデヤリマス、まだ動かない！ 本当に動かない！',
    キュウリョウビマエ: 'キュウリョウビマエ、苦しい！ もう残っていない！',
    ハンガクシール: 'ハンガクシール、苦しいか！ それでも売れ残る！ いや、粘る！',
    トリアエズビール: 'トリアエズビール、いつも通りの先行策！',
    サイシュウデンシャ: 'サイシュウデンシャ、間に合うか！',
    ユウキュウショウカ: 'ユウキュウショウカ、今年も動かない！',
  };
  const WAKU = ['#ffffff', '#222226', '#e0201a', '#1a66d8', '#ffdc1e', '#1f9a3c', '#ff8a1a', '#ff92c0'],
    WINK = ['#111', '#fff', '#fff', '#fff', '#111', '#fff', '#111', '#111'];
  const ZK = [
    [-5, 41],
    [-5, 40],
    [-5, 39],
    [-5, 38],
    [-5, 37],
    [-5, 37],
    [-5, 38],
    [-5, 39],
    [-5, 40],
    [-5, 41],
    [-5, 42],
    [-5, 41],
    [-5, 40],
  ];
  const digs = (s, x, y, k, z = 1) => {
    g.fillStyle = k;
    [...String(s)].forEach((d, i) =>
      D5[d].forEach((b, r) => {
        for (let c = 0; c < 3; c++) if ((b >> (2 - c)) & 1) g.fillRect(x + (i * 4 + c) * z, y + r * z, z, z);
      }),
    );
  };
  /* 蹄の音は、足音の素材から一歩ずつ切り出す */
  const hoofs = (v = 0.4) =>
    se('walk', {
      vol: v * rnd(0.8, 1),
      at: pick([0.03, 1.33, 1.96, 2.56, 3.25]),
      len: 0.13,
      rate: rnd(0.72, 0.86),
    });
  /* 横に長い景色：向正面 → コーナー → スタンド前 */
  const PANO = () => {
    const e = mk(1600, 96),
      x = e.getContext('2d'),
      f = mk(320, 180),
      y = f.getContext('2d', { willReadFrequently: true });
    y.drawImage(im.farm, 0, 0);
    const q = y.getImageData(0, 0, 320, 66),
      D = q.data;
    for (let i = 0; i < D.length; i += 4)
      if (D[i + 2] > 200 && D[i] < 110) {
        D[i] = 10;
        D[i + 1] = 147;
        D[i + 2] = 242;
      }
    y.putImageData(q, 0, 0);
    x.fillStyle = '#0a93f2';
    x.fillRect(0, 0, 1600, 96);
    const put = (m, sy, sh, dy, X, fl) => {
      x.save();
      if (fl) {
        x.translate(X + 320, 0);
        x.scale(-1, 1);
        X = 0;
      }
      x.drawImage(m, 0, sy, 320, sh, X, dy, 320, sh);
      x.restore();
    };
    put(f, 0, 64, 32, 0, 0);
    put(f, 0, 64, 32, 320, 1);
    put(im.stand, 42, 96, 0, 640, 0);
    put(im.stand, 42, 96, 0, 960, 1);
    put(im.stand, 42, 96, 0, 1280, 0);
    for (let X = 600; X < 690; X += 3) {
      const h = 26 + R(10 * sin(X * 0.2) + 8 * sin(X * 0.07));
      x.fillStyle = X % 2 ? '#2c7a1f' : '#37902a';
      x.fillRect(X, 96 - h, 4, h);
    }
    return e;
  };
  async function race(n, key = 'wait') {
    const o = TAC[key],
      need = 105 + 12 * n;
    hide('box');
    hide('stat');
    fgs();
    hide('gauge');
    await op(
      ['新馬戦（デビュー戦）', '未勝利戦', '未勝利戦（１番人気）', '一勝クラス', 'G1レース'][n - 1],
      '押している間、走る。',
      '離すと、体力が戻る。',
      '最後の直線は、とにかく連打！',
      `<small>作戦「${o.n}」　${o.d}</small>`,
    );
    $('stage').classList.add('race');
    bg('');
    const LEN = 430,
      PX = 14,
      HL = 6.5,
      C1 = 0.4,
      C2 = 0.69,
      max = G.hp / 3;
    const me = { me: 1, num: 7, x: 0, v: 0, st: max, tired: 0, ph: 0, l: 4, tl: 2, nm: NAMES[6] },
      vs = 18 + (G.sp - 60) * 0.026 + (key == 'outer' ? 0.5 : 0);
    /* 相手の強さ（左から、デビュー戦〜G1）。数字を小さくすると、かんたんになる。
       負けが続くと、相手が少しずつ弱くなる */
    const base = [15.6, 15.7, 15.85, 16, 16.2][n - 1] - Math.min(0.6, G.row * 0.15),
      A = [];
    {
      const ord = [...Array(15).keys()].sort(() => Math.random() - 0.5);
      for (let i = 1, j = 0; i < 17; i++)
        if (i != 7) {
          const k = j % 4;
          A.push({
            num: i,
            x: 0,
            v: 0,
            ph: Math.random(),
            l: i < 7 ? (i - 1) * 0.64 : 4 + (i - 7) * 1.15,
            tl: (Math.random() * 5) | 0,
            b: base + (ord[j] / 14) * 1.5,
            w: rnd(0, 6),
            k,
            c: (i * 3 + n) % 5,
            nm: NAMES[i - 1],
            cd: 0,
          });
          j++;
        }
    }
    const all = [...A, me],
      rank = () => 1 + A.filter((a) => a.x > me.x).length;
    const ahead = (a) => {
      let b = null;
      for (const c of all) if (c != a && Math.abs(c.l - a.l) < 0.72 && c.x > a.x && (!b || c.x < b.x)) b = c;
      return b;
    };
    const free = (a, l) =>
      l >= 0 &&
      l <= 4 &&
      !all.some((c) => c != a && Math.abs(c.l - l) < 0.72 && Math.abs(c.x - a.x) < HL - 0.5);
    const evs = key == 'front' || key == 'outer' ? [] : key == 'fear' ? [0.14, 0.24, 0.36, 0.5] : [0.2, 0.5];
    let t = 0,
      pre = 4 + rnd(0.2, 0.8),
      lamp = 0,
      SP = 0,
      gone = 0,
      late = o.late || 0,
      ev = 0,
      bad = 0,
      note = '',
      nt = 0,
      over = 0,
      fin = 0,
      ft = 0,
      M = 0,
      hit = 0,
      tapped = -1,
      beat = 0,
      com = 0,
      best = 0,
      wp = 0,
      qual = '',
      qt = 0,
      lv = 'スターターの赤旗が振られました。',
      lt = 0,
      pan = 0,
      good = 0,
      rt = 0,
      ai = 0,
      mash = 0,
      ow = 0;
    const tell = (x, q = 1.2) => {
        note = x;
        nt = q;
      },
      call = (x, q = 2.8) => {
        lv = x;
        lt = q;
      };
    const m = add('msg'),
      rkE = add('rank', '<b></b> 番手'),
      stE = add('stam', '<span>体力</span><u><b></b></u><em></em>'),
      dE = add('dist'),
      cE = add('call', '<b>実況</b><span></span>');
    for (const e of [m, rkE, stE, dE]) e.className = 'pl';
    const hi = stE.querySelector('em'),
      sb = stE.querySelector('b');
    press = 0;
    steer = 0;
    const spread = (k) => [1.5, 0.8, 0, -0.8][k];
    const body = (a, y, X) => {
      const run = a.v > 2,
        f = run ? ((a.ph * 12) | 0) % 12 : 12,
        ys = y - 92 + 4;
      if (a.me) g.drawImage(im.uma, (run ? 16 + f : 0) * 144, 0, 144, 92, X - 66, ys, 144, 92);
      else g.drawImage(im.coat, f * 144, a.c * 92, 144, 92, X - 66, ys, 144, 92);
      if (a.me && wp > 0 && run)
        g.drawImage(im.jkme, ((wp > 0.1 ? 0 : 12) + f) * 144, 0, 144, 92, X - 66, ys, 144, 92);
      else g.drawImage(im.jk, f * 144, (a.num - 1) * 92, 144, 92, X - 66, ys, 144, 92);
      const [zx, zy] = ZK[f],
        s = String(a.num),
        w = s.length * 8 - 2;
      g.fillStyle = '#fff';
      g.fillRect(X + zx - 7, ys + 87 - zy - 5, 17, 11);
      digs(s, X + zx - R(w / 2), ys + 87 - zy - 5, '#111', 2);
    };
    const draw = () => {
      const d = me.x * PX,
        pr = me.x / LEN,
        cx = gone ? 104 : 112;
      const tp =
        pr < C1
          ? (pr / C1) * 150
          : pr < C2
            ? 150 + ((pr - C1) / (C2 - C1)) * 850
            : 1000 + ((pr - C2) / (1 - C2)) * 200;
      pan = Math.min(1280, tp);
      g.drawImage(im.pano, -R(pan), -8);
      if (pr > C2 - 0.06)
        for (let i = 0; i < 14; i++) {
          g.fillStyle = pick(['#fff', '#f4d060', '#d8443a', '#333']);
          g.fillRect(R(rnd(0, 320)), R(rnd(70, 79)), 2, 1);
        }
      g.fillStyle = '#46c02c';
      g.fillRect(0, 86, 320, 94);
      g.fillStyle = '#3fb327';
      for (let i = -1; i < 4; i++) {
        const x = i * 160 - (R(d) % 160);
        g.beginPath();
        g.moveTo(x + 60, 86);
        g.lineTo(x + 140, 86);
        g.lineTo(x + 90, 180);
        g.lineTo(x - 20, 180);
        g.fill();
      }
      g.fillStyle = '#2f8f22';
      for (let i = 0; i < 26; i++) {
        const x = ((((i * 97 - R(d)) % 340) + 340) % 340) - 10;
        g.fillRect(x, 96 + ((i * 37) % 82), 5, 1);
      }
      /* 内ラチ */ const o1 = R(d * 0.96) % 36;
      g.fillStyle = '#c4ccd0';
      for (let i = 0; i < 11; i++) g.fillRect(i * 36 - o1, 84, 2, 11);
      g.fillStyle = '#fff';
      g.fillRect(0, 82, 320, 3);
      g.fillStyle = '#c4ccd0';
      g.fillRect(0, 85, 320, 1);
      /* ハロン棒：残り200mごと */ for (let k = 2; k < 16; k += 2) {
        const X = cx + R((LEN * (1 - k / 16) - me.x) * PX * 0.97);
        if (X > -12 && X < 330) {
          for (let i = 0; i < 5; i++) {
            g.fillStyle = i & 1 ? '#fff' : '#e0201a';
            g.fillRect(X, 66 + i * 6, 3, 6);
          }
          g.fillStyle = '#fff';
          g.fillRect(X - 5, 54, 13, 12);
          digs(k, X - (k > 9 ? 2 : 0), 57, '#111', k > 9 ? 1 : 1);
        }
      }
      const gp = cx + 46 + R((LEN - me.x) * PX);
      if (gp < 340) {
        g.fillStyle = '#fff';
        g.fillRect(gp, 40, 4, 140);
        g.fillStyle = '#e0201a';
        for (let y = 52; y < 180; y += 16) g.fillRect(gp, y, 4, 8);
        g.fillRect(gp - 6, 28, 16, 16);
        g.fillStyle = '#fff';
        g.fillRect(gp - 3, 31, 10, 10);
        g.fillStyle = '#e0201a';
        g.fillRect(gp, 34, 4, 4);
      }
      const L = all
        .map((a) => ({ a, X: cx + R((a.x - me.x) * PX + (me.l - a.l) * 4), y: 106 + a.l * 11 }))
        .filter((q) => q.X > -90 && q.X < 410 && q.y < 262)
        .sort((p, q) => p.a.l - q.a.l);
      const gx = cx + R(-me.x * PX) - 62,
        gate = gx > -130;
      if (gate) for (let i = 0; i < 4; i++) g.drawImage(im.sgate, gx + 16 - i * 4, 6 + i * 14);
      for (const { a, X, y } of L) {
        g.fillStyle = '#2c8a1e';
        g.fillRect(X - 30, R(y) - 1, 52, 3);
        body(a, R(y), X);
        if (a.v > 12)
          for (let i = 0; i < 2; i++)
            if (Math.random() < 0.4) {
              g.fillStyle = pick(['#2f8f22', '#7a5228', '#b9d823']);
              g.fillRect(X - 34 - R(rnd(0, 16)), R(y) - R(rnd(0, 8)), 2, 2);
            }
      }
      if (gate) {
        g.drawImage(im.sgate, gx, 56);
        if (!gone) g.drawImage(im.sdoor, gx, 56);
      }
      /* スターターの台と赤旗、信号 */ const sx = gx + 186;
      if (sx > -70 && sx < 330) {
        const y = 104;
        g.fillStyle = '#2c8a1e';
        g.fillRect(sx - 24, 147, 56, 3);
        for (const x of [-20, 22]) {
          g.fillStyle = '#c4ccd0';
          g.fillRect(sx + x, y, 4, 44);
        }
        g.fillStyle = '#e4e6e2';
        for (let i = 0; i < 5; i++) g.fillRect(sx - 16, y + 6 + i * 8, 38, 2);
        g.drawImage(im.starter, ((t * 2) & 1) * 52, 0, 52, 66, sx - 22, y - 62, 52, 66);
        g.fillStyle = '#fff';
        g.fillRect(sx - 24, y, 54, 5);
        g.fillStyle = '#99a2a7';
        g.fillRect(sx - 24, y + 5, 54, 2);
        g.fillStyle = '#fff';
        g.fillRect(sx - 24, y - 16, 54, 2);
        for (const x of [-24, 2, 28]) g.fillRect(sx + x, y - 16, 2, 16);
        /* 旗：振り上げて左右に */ const w = SP < 1.9 && !gone ? sin(SP * 7) * 13 : 15,
          hx = sx + 12,
          hy = y - 39,
          tx = hx + R(w),
          ty = hy - 17;
        g.fillStyle = '#6e3a1c';
        for (let i = 0; i <= 24; i++)
          g.fillRect(R(hx + ((tx - hx) * i) / 24), R(hy + ((ty - hy) * i) / 24), 2, 2);
        const dir = SP < 1.9 && !gone ? (Math.cos(SP * 7) > 0 ? -1 : 1) : 1;
        for (let i = 0; i < 22; i++) {
          const yy = R(sin(i * 0.45 - (SP + t) * 9) * 2);
          g.fillStyle = i % 7 < 5 ? '#e60505' : '#b00404';
          g.fillRect(tx + dir * i, ty + yy, 1, 15);
        }
      }
      const qx = gx + 128;
      if (qx > -60 && qx < 330) {
        g.fillStyle = '#99a2a7';
        g.fillRect(qx + 6, 96, 4, 52);
        g.fillStyle = '#111';
        g.fillRect(qx, 47, 16, 50);
        g.fillStyle = '#3a3f44';
        g.fillRect(qx + 1, 48, 14, 48);
        for (let i = 0; i < 3; i++) {
          const on = gone ? i == 2 : i < lamp,
            y = 51 + i * 15;
          g.fillStyle = gone && i == 2 ? '#3cff5a' : on ? '#ff2a1a' : '#15181a';
          g.fillRect(qx + 4, y, 8, 12);
          g.fillRect(qx + 2, y + 2, 12, 8);
          if (on) {
            g.fillStyle = '#fff';
            g.fillRect(qx + 5, y + 2, 3, 3);
          }
        }
      }
      const my = 106 + me.l * 11;
      g.fillStyle = '#fff';
      g.fillRect(cx + 8, R(my) - 84, 11, 3);
      g.fillRect(cx + 10, R(my) - 81, 7, 2);
      g.fillRect(cx + 12, R(my) - 79, 3, 2);
      g.fillStyle = '#e60505';
      g.fillRect(cx + 9, R(my) - 83, 9, 2);
      g.fillRect(cx + 11, R(my) - 81, 5, 2);
      g.fillRect(cx + 13, R(my) - 79, 1, 1);
      /* 並び順：枠の色と馬番 */ const rk = [...all].sort((a, b) => b.x - a.x);
      if (gone)
        rk.forEach((a, i) => {
          const X = 70 + i * 12,
            w = (a.num - 1) >> 1;
          g.fillStyle = a.me ? '#ffe11a' : '#000';
          g.fillRect(X - 1, 4, 12, 11 + (a.me ? 2 : 0));
          g.fillStyle = WAKU[w];
          g.fillRect(X, 5, 10, 9);
          digs(a.num, X + (a.num > 9 ? 1 : 3), 7, WINK[w]);
        });
      /* コース図 */ const ox = 292,
        oy = 30,
        mp = (p, l) => {
          const s = (p * 1.0 + 0.06) % 1;
          let x, y;
          if (s < 0.4) {
            x = 14 - (s / 0.4) * 28;
            y = -9;
          } else if (s < 0.66) {
            const a = -PI / 2 - ((s - 0.4) / 0.26) * PI;
            x = -14 + Math.cos(a) * 9;
            y = sin(a) * 9;
          } else {
            x = -14 + ((s - 0.66) / 0.34) * 28;
            y = 9;
          }
          return [R(ox + x), R(oy + y)];
        };
      g.fillStyle = '#000a';
      g.fillRect(264, 15, 56, 31);
      g.fillStyle = '#58d23a';
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * 2 * PI,
          x = Math.cos(a),
          y = sin(a);
        g.fillRect(R(ox + (x > 0 ? 14 : -14) + x * 9), R(oy + y * 9), 2, 2);
      }
      g.fillRect(ox - 14, oy - 9, 29, 2);
      g.fillRect(ox - 14, oy + 9, 29, 2);
      for (const a of [...rk].reverse()) {
        const [x, y] = mp(cl(a.x / LEN, 0, 1) * 0.935);
        g.fillStyle = a.me ? '#e60505' : '#fff';
        g.fillRect(x - (a.me ? 1 : 0), y - (a.me ? 1 : 0), a.me ? 4 : 2, a.me ? 4 : 2);
      }
      /* 連打の勢い */ if (pr > C2 && !over) {
        const X = 95,
          Y = 145,
          u = 130;
        g.fillStyle = '#000';
        g.fillRect(X - 3, Y - 3, u + 6, 16);
        g.fillStyle = '#444';
        g.fillRect(X, Y, u, 10);
        g.fillStyle = M > 0.6 ? '#ff2a1a' : M > 0.3 ? '#ffe11a' : '#58d23a';
        g.fillRect(X, Y, R(u * M), 10);
      }
    };
    const comm = () => {
      const rk = [...all].sort((a, b) => b.x - a.x),
        L = rk[0],
        S = rk[1],
        r = rank(),
        pr = me.x / LEN,
        gap = (L.x - S.x) / HL,
        gs =
          gap < 0.12
            ? 'ほとんど並んで'
            : gap < 0.35
              ? 'クビ差で'
              : gap < 0.8
                ? '半馬身差で'
                : gap < 1.6
                  ? '一馬身差で'
                  : '大きく離して';
      const p = [
        () => `先頭は${L.num}番${L.nm}、${gs}${S.num}番${S.nm}。`,
        () =>
          `${me.nm}は現在${r}番手。${['最内', '内', '馬群の真ん中', '外', '大外'][R(me.l)]}を追走しています。`,
        () => GAG[L.nm] || `先頭は${me.nm}！ 今日も早く帰りたい！`,
        () => GAG[pick(A).nm],
      ];
      if (pr > C2)
        p.splice(
          0,
          2,
          () =>
            r == 1
              ? `${me.nm}先頭！ ${me.nm}先頭だ！`
              : r < 5
                ? `${me.nm}伸びてきた！ 先頭の${L.nm}に迫る！`
                : `先頭は${L.nm}！ ${me.nm}は${r}番手、届くのか！`,
          () => `残りわずか！ ${L.nm}と${S.nm}、激しい競り合い！`,
        );
      return pick(p)();
    };
    const seen = new Set();
    let acc = 0;
    const p = run({
      rk: rank,
      me,
      A,
      LEN,
      C2,
      PERF: 0.5,
      free: (l) => free(me, l),
      ahead: () => ahead(me),
      ev: () => ev,
      gone: () => gone,
      up(dt) {
        if (!gone) {
          pre -= dt;
          SP += dt;
          {
            const n = SP < 1.9 ? 0 : Math.min(2, 1 + (((SP - 1.9) / 1) | 0));
            if (n > lamp) {
              lamp = n;
              beep(880, 0.16);
              if (n == 1) call('各馬、ゲートに入りました。');
            }
          }
          press = 0;
          if (pre <= 0) {
            gone = 1;
            beep(1760, 0.6);
            se('gate');
            bgm(n == 5 ? 'g1' : 'race');
            rt = 0;
            call('スタートしました！', 1.8);
            if (o.late) tell(key == 'late' ? '音に驚いて、出遅れた！' : '体が、動かない……！');
          }
          m.textContent = gone || SP < 1.9 ? '' : 'よーい……';
          nt -= dt;
          hi.textContent = o.late ? '' : '青になったら押す！';
          hi.className = '';
          cE.lastChild.textContent = lv;
          dE.textContent = '1600m';
          rkE.style.visibility = 'hidden';
          sb.style.width = '100%';
          return;
        }
        rkE.style.visibility = '';
        t += dt;
        nt -= dt;
        qt -= dt;
        wp -= dt;
        const pr = me.x / LEN,
          last = pr > C2,
          f = ahead(me),
          fd = f ? f.x - me.x : 99,
          open = t < 3.2;
        if (!good && !late) {
          rt += dt;
          if (press || hold) {
            good = 1;
            if (rt < 0.45) {
              me.v = Math.max(me.v, 9);
              me.x += 0.6;
              tell('好スタート！');
              ach(14);
              se('up', { vol: 0.6 });
            }
            press = 0;
          } else if (rt > 1) good = 1;
        }
        ai -= dt;
        if (!over && !open && ai < 0) {
          ai = 0.22;
          const L = R(me.tl),
            room = (l) => {
              let d = 40;
              for (const c of A) if (Math.abs(c.l - l) < 0.72 && c.x > me.x + 1) d = Math.min(d, c.x - me.x);
              return d;
            },
            now = room(L),
            ok = (l) =>
              l >= 0 && l <= 4 && !A.some((c) => Math.abs(c.l - l) < 0.6 && Math.abs(c.x - me.x) < HL - 1.6);
          const go = (hold || last) && now < 9.5;
          let b = L,
            bd = now + 1.5;
          for (const l of [L - 1, L + 1])
            if (ok(l)) {
              const d = room(l);
              if (go && d > bd) {
                b = l;
                bd = d;
              }
            }
          if (b == L && !last && now > 14 && L > 1 && ok(L - 1) && room(L - 1) > 14) b = L - 1;
          me.tl = b;
        }
        if (!over) {
          if (evs.length && pr > evs[0]) {
            evs.shift();
            if (key == 'read') tell('読めていた！');
            else if (G.mt >= need) {
              tell('動じない！');
              se('up', { vol: 0.6 });
            } else {
              ev = 0.9;
              me.st = Math.max(0, me.st - max * 0.16);
              tell('寄せられて、あせった！　体力が減った', 1.5);
              se('neigh', { vol: 0.5 });
            }
          }
          if (ev > 0) ev -= dt;
          const rk0 = rank(),
            slip = fd < 11 && !open,
            boost = slip ? (key == 'wait' ? 2.6 : 1.7) : key == 'good' && rk0 > 1 && rk0 < 6 ? 2 : 1;
          let tv = 15 + (key == 'last' && !last ? -0.15 : 0) + (key == 'front' && pr < 0.3 ? 0.9 : 0);
          if (t < late) tv = 1.5;
          else if (last) {
            for (; press > 0; press--) {
              M = Math.min(1, M + 0.15); // 一回の連打の効き方
              mash++;
              me.st = Math.max(0, me.st - max * 0.008);
              if (t - ow > 0.2) {
                ow = t;
                wp = 0.16;
                se('whip', { vol: 0.5, at: 1.22, len: 0.25 });
              }
            }
            if (hold) M = Math.max(M, 0.25);
            M = Math.max(0, M - 1.15 * M * dt);
            tv =
              15.9 +
              (me.st > 0 ? 1 : 0.5) *
                M *
                (3.9 + (G.sp - 60) * 0.012) *
                (key == 'last' ? 1.3 : key == 'front' ? 0.85 : 1) +
              Math.min(0.5, (me.st / max) * 0.5);
          } else if (me.tired > 0) {
            me.tired -= dt;
            tv = 12.4;
            me.st = Math.min(max, me.st + 14 * dt);
          } else if (hold && me.st > 0) {
            tv = vs + (key == 'front' && pr < 0.3 ? 0.4 : 0);
            me.st -= (key == 'outer' ? 18 : 15) * dt;
            if (me.st <= 0) {
              me.st = 0;
              me.tired = 1;
              se('flute');
            }
          } else me.st = Math.min(max, me.st + 8.5 * boost * dt);
          if (!open && fd < HL + 0.9 && tv > f.v) {
            tv = Math.min(tv, f.v - (fd < HL ? 0.5 : 0));
            me.v = Math.min(me.v, f.v + 0.25);
          }
          me.v += (tv - me.v) * Math.min(1, dt * (me.v < 11 ? 1.6 : 3));
        }
        press = 0;
        const cz = (a) => {
          const q = a.x / LEN;
          return q > C1 && q < C2 ? 1 + 0.013 * (2 - a.l) : 1;
        };
        me.x += me.v * dt * cz(me);
        const o0 = me.ph,
          dp = (me.v * dt * PX) / 109;
        acc += dp;
        me.ph = (me.ph + dp) % 1;
        if (((o0 * 4) | 0) != ((me.ph * 4) | 0)) hoofs(((me.ph * 4) | 0) == 3 ? 0.2 : 0.42);
        me.l += cl(me.tl - me.l, -1.9 * dt, 1.9 * dt);
        for (const a of A) {
          const q = a.x / LEN;
          let v =
            a.b +
            sin(t * 0.8 + a.w) * 0.35 +
            (q < 0.12 ? spread(a.k) : 0) +
            (q > C2 ? [-0.35, 0.15, 0.75, 1.15][a.k] : [0.2, 0.1, -0.1, -0.2][a.k]);
          if (!open) {
            const b = ahead(a),
              e = b ? b.x - a.x : 99;
            a.cd -= dt;
            if (e < HL + 1 && v > b.v) {
              v = Math.min(v, b.v - (e < HL ? 0.5 : 0));
              a.v = Math.min(a.v, b.v + 0.2);
              if (a.cd < 0) {
                a.cd = rnd(0.4, 1.3);
                const L = Math.random() < 0.5 ? [1, -1] : [-1, 1];
                for (const s of L) {
                  const l = cl(R(a.tl) + s, 0, 4);
                  if (l != R(a.tl) && free(a, l)) {
                    a.tl = l;
                    break;
                  }
                }
              }
            }
          }
          a.v += (v - a.v) * Math.min(1, dt * (a.v < 11 ? 1.5 : 3));
          a.x += a.v * dt * cz(a);
          a.ph = (a.ph + (a.v * dt * PX) / 109) % 1;
          {
            const r = a.l > 4.2 ? 4.5 : 1.4;
            a.l += cl(a.tl - a.l, -r * dt, r * dt);
          }
          if (a.x >= LEN && !a.t) a.t = t - (a.x - LEN) / a.v;
        }
        lt -= dt;
        const ev1 = (k, c, x) => {
          if (c && !seen.has(k)) {
            seen.add(k);
            call(x, 2.6);
          }
        };
        ev1('c', pr > C1, '第３コーナーから第４コーナーへ！ 馬群がぎゅっと固まります！');
        ev1('s', pr > C2, 'さあ最後の直線！ 各馬いっせいに追い出した！');
        ev1(
          '2',
          pr > 0.875,
          `残り200！ ${rank() == 1 ? me.nm + '先頭！ このまま帰れるか！' : me.nm + '、現在' + rank() + '番手！'}`,
        );
        if (lt < 0 && !over) call(comm());
        if (me.x >= LEN && !over) {
          over = 1;
          me.t = t - (me.x - LEN) / me.v;
          fin = 1 + A.filter((a) => a.t && a.t < me.t).length;
          m.textContent = '';
          add('goal', `${fin}着`).className = 'pl';
          ft = t;
          const w = fin == 1 ? me : A.reduce((a, b) => ((b.t || 99) < (a.t || 99) ? b : a));
          call(`${w.nm}、１着でゴールイン！${fin == 1 ? ' 定時退社だーーー！' : ''}`, 9);
          if (fin == 1) se('sp5');
        }
        if (over && t - ft > 1.9) {
          for (const a of A) if (!a.t) a.t = t + (LEN - a.x) / Math.max(14, a.v);
          this.end(fin);
        }
        const r = me.st / max;
        m.style.bottom = last && !over ? 'calc(var(--u)*44)' : '';
        m.textContent = over
          ? ''
          : nt > 0
            ? note
            : last
              ? pr < C2 + 0.07 || M < 0.3
                ? '連打！！'
                : ''
              : open
                ? ''
                : me.tired > 0 || r < 0.22
                  ? '離して休もう'
                  : !hold && r > 0.85
                    ? '押して走ろう！'
                    : '';
        m.style.background =
          (last && !(nt > 0)) || (!last && !hold && r > 0.85 && !(nt > 0)) ? 'var(--red)' : '';
        hi.textContent = last ? '連打！' : me.tired > 0 ? 'バテた……' : hold ? '走っている' : '休んでいる';
        hi.className = last || hold ? 'on' : '';
        rkE.firstChild.textContent = over ? fin : rank();
        dE.textContent = over ? 'ゴール' : `残り ${Math.max(0, R(((LEN - me.x) / LEN) * 160) * 10)}m`;
        cE.lastChild.textContent = lv;
        sb.style.width = (me.st / max) * 100 + '%';
        sb.style.background = me.tired > 0 ? '#999' : me.st / max < 0.3 ? '#ff2a1a' : '#58d23a';
      },
      draw,
    });
    const rk = await p;
    $('stage').classList.remove('race');
    bgm('');
    bg('stand');
    (SEL.rk = SEL.rk || []).push(n + key + ':' + rk);
    G.gain = o.gain || 0;
    if (rk == 1) {
      if (n == 1) ach(12);
      if (n == 5 && !G.lose) ach(13);
      if (G.lose > 2) ach(16);
      G.row = 0;
    } else {
      G.lose++;
      G.row++;
    }
    if (rk == 16) ach(17);
    if (mash >= 40) ach(15);
    if (mash >= 25) ach(4);
    if (late && rk <= 5) ach(6);
    /* 着順掲示 */ const R0 = [...all].sort((a, b) => a.t - b.t),
      dif = (i) => {
        if (!i) return tm(R0[0].t);
        const d = ((R0[i].t - R0[i - 1].t) * 17) / HL;
        return d < 0.06
          ? 'ハナ'
          : d < 0.14
            ? 'アタマ'
            : d < 0.3
              ? 'クビ'
              : d < 0.65
                ? '１/２'
                : d < 0.9
                  ? '３/４'
                  : d > 9
                    ? '大差'
                    : String(Math.max(1, R(d))).replace(/\d/g, (c) => '０１２３４５６７８９'[c]);
      },
      tm = (s) => {
        const x = 94.5 + (s - 27) * 1.4;
        return `${(x / 60) | 0}:${(x % 60).toFixed(1).padStart(4, '0')}`;
      },
      row = (i) => {
        const a = R0[i],
          w = (a.num - 1) >> 1;
        return `<tr class="${a.me ? 'me' : ''}"><td>${i + 1}</td><td><b style="background:${WAKU[w]};color:${WINK[w]}">${a.num}</b></td><td>${a.nm}</td><td>${dif(i)}</td></tr>`;
      };
    const mi = R0.indexOf(me);
    await panel(
      `<div class="sheet"><h2>確定　着順</h2><table>${[0, 1, 2, 3, 4].map(row).join('')}${mi > 4 ? row(mi) : ''}</table></div><button class="go">次へ</button>`,
    );
    hide('pan');
    show('gauge');
    stat();
    return mi + 1;
  }
  /* ---------- 脱出編（横スクロール） ---------- */
  const vse = (...a) => se(...a),
    vaud = () => aud();
  const RUN = (() => {
    const $ = (i) => document.getElementById('x' + i),
      W = 320,
      H = 180,
      FL = 152;
    const mk = (w, h) => {
      const e = document.createElement('canvas');
      e.width = w;
      e.height = h;
      return e;
    };
    const g = $('cv').getContext('2d'),
      lc = mk(W, H),
      L = lc.getContext('2d'),
      mc = mk(W, H),
      M = mc.getContext('2d');
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const R = Math.round,
      sin = Math.sin,
      PI = Math.PI,
      cl = (v, a, z) => Math.max(a, Math.min(z, v)),
      rnd = (a, z) => a + Math.random() * (z - a),
      pick = (a) => a[(Math.random() * a.length) | 0];
    const show = (i, v = 'block') => ($(i).style.display = v),
      hide = (i) => ($(i).style.display = 'none');
    /* ---------- 絵 ---------- */
    const I = {},
      FW = { uma: 144, zan: 144, bone: 144 },
      CX = { uma: 66, zan: 66, bone: 66 };
    const img = (n) =>
      new Promise((f) => {
        const m = new Image();
        m.onload = () => {
          I[n] = m;
          f();
        };
        m.onerror = () => f();
        m.src = asset('a/' + n + (n == 'road' ? '.jpg' : '.png'));
      });
    /* 部屋の明かりの色を、人と馬にも掛ける */
    const TINT = { barn: '#e6cdb0', office: '#b4cfd0', yard: '#9a9ecb', road: '#9a9ecb' },
      SH = {};
    function shade(n, rm) {
      const k = n + rm;
      if (SH[k]) return SH[k];
      const s = I[n],
        e = mk(s.width, s.height),
        x = e.getContext('2d');
      x.drawImage(s, 0, 0);
      x.globalCompositeOperation = 'multiply';
      x.fillStyle = TINT[rm];
      x.fillRect(0, 0, e.width, e.height);
      x.globalCompositeOperation = 'destination-in';
      x.drawImage(s, 0, 0);
      return (SH[k] = e);
    }
    function spr(c, n, f, x, y, dir, rm, lit) {
      const w = FW[n] || 52,
        s = lit || !rm ? I[n] : shade(n, rm),
        h = s.height;
      x = R(x);
      y = R(y) - h;
      if (dir < 0) {
        c.save();
        c.translate(x, 0);
        c.scale(-1, 1);
        c.drawImage(s, f * w, 0, w, h, -(CX[n] || 22), y, w, h);
        c.restore();
      } else c.drawImage(s, f * w, 0, w, h, x - (CX[n] || 22), y, w, h);
    }
    const uma = (o, t = S.time) =>
      o.eat
        ? 33 + ((t * 3) & 3)
        : o.mv
          ? 4 + (((o.ph * 12) | 0) % 12)
          : o.limp
            ? 37 + ((t * 0.9) & 1)
            : (t * 1.6) & 3;
    const gal = (p) => 16 + (((((p % 1) + 1) * 12) | 0) % 12),
      leap = (v) => (v < -190 ? 28 : v < -70 ? 29 : v < 90 ? 30 : v < 210 ? 31 : 32);
    const hito = (o) => (o.mv ? 2 + ((o.ph * 8) & 7) : (S.time * 1.2) & 1);
    /* 懐中電灯：段のついた円すい */
    function cone(len, a, b, c0) {
      const e = mk(len + 4, a + b + 8),
        x = e.getContext('2d'),
        d = x.createImageData(e.width, e.height);
      for (let j = 0; j < e.height; j++)
        for (let i = 0; i < e.width; i++) {
          const u = i / len,
            y = j - a - 4,
            h = y < 0 ? -y / (c0 + (a - c0) * u) : y / (c0 + (b - c0) * u),
            v = Math.max(u * u, h * 0.95);
          let A = u > 1 || h > 1 ? 0 : v < 0.45 ? 1 : v < 0.72 ? 0.78 : v < 0.9 ? 0.5 : 0.24;
          d.data[(j * e.width + i) * 4 + 3] = A * 255;
        }
      x.putImageData(d, 0, 0);
      return { e, y: a + 4 };
    }
    const LAMP = cone(108, 22, 32, 3),
      HEAD = cone(230, 26, 26, 5);
    const stamp = (k, x, y, dir) => {
      M.save();
      M.translate(R(x), R(y) - k.y);
      M.scale(dir, 1);
      M.drawImage(k.e, 0, 0);
      M.restore();
    };
    const se = (n, vol = 0.8, len = 0, at = 0, rate = 1) => vse(n, { vol: vol * 0.75, len, at, rate }),
      aud = vaud;
    /* 蹄は足音の素材から一歩ずつ切り出す */
    const STEP = [0.03, 1.33, 1.96, 2.56, 3.25];
    const sfx = {
      hoof(v = 0.5) {
        se('walk', v * rnd(0.8, 1), 0.13, pick(STEP), rnd(0.74, 0.86));
      },
      ok() {
        se('basket', 0.3, 0.2);
      },
      bad() {
        se('punch', 0.5);
      },
      spot() {
        se('light', 0.6);
      },
      zap() {
        se('light', 0.8);
        se('punch', 0.7);
      },
      latch() {
        se('basket', 0.22, 0.15, 0, 0.7);
      },
      key() {
        se('basket', 0.2, 0.1, 0, 1.5);
      },
    };
    /* ---------- 入力 ---------- */
    const K = { l: 0, r: 0, a: 0, d: 0 },
      P = { l: 0, r: 0, a: 0, d: 0 };
    const down = (k) => {
        aud();
        if (!K[k]) P[k] = 1;
        K[k] = 1;
      },
      upk = (k) => (K[k] = 0);
    const MAP = {
      ArrowLeft: 'l',
      KeyA: 'l',
      ArrowRight: 'r',
      KeyD: 'r',
      Space: 'a',
      Enter: 'a',
      KeyZ: 'a',
      KeyE: 'a',
      ArrowUp: 'a',
      KeyW: 'a',
      ArrowDown: 'd',
      KeyS: 'd',
    };
    addEventListener('keydown', (e) => {
      if (!ON) return;
      if (ncb) {
        if (/^\d$/.test(e.key)) npress(e.key);
        else if (e.key == 'Backspace') npress('消');
        else if (e.key == 'Escape') npress('戻');
        else return;
        e.preventDefault();
        return;
      }
      const k = MAP[e.code];
      if (!k) return;
      if (e.target.tagName == 'BUTTON' && k == 'a') {
        e.target.blur();
      }
      e.preventDefault();
      if (!e.repeat) down(k);
    });
    addEventListener('keyup', (e) => {
      if (!ON) return;
      const k = MAP[e.code];
      k && upk(k);
    });
    addEventListener('blur', () => {
      for (const k in K) K[k] = 0;
    });
    for (const [i, k] of [
      ['bL', 'l'],
      ['bR', 'r'],
      ['bD', 'd'],
      ['bA', 'a'],
    ]) {
      const e = $(i);
      e.onpointerdown = (v) => {
        v.preventDefault();
        e.setPointerCapture(v.pointerId);
        e.classList.add('on');
        down(k);
      };
      e.onpointerup = e.onpointercancel = () => {
        e.classList.remove('on');
        upk(k);
      };
    }
    $('root').onpointerdown = (e) => {
      aud();
      if (e.target.closest('button,a') || ncb) return;
      /* 画面の外側（黒い所）は、会話と逃げる場面だけ反応する */
      if (!e.target.closest('#xstage') && !dlg && !(S.sc && S.sc.ob)) return;
      if (dlg && dlg.op) return;
      down('a');
    };
    addEventListener('pointerup', (e) => {
      if (!e.target.closest || !e.target.closest('#xpad')) upk('a');
    });
    $('mute').onclick = (e) => {
      document.getElementById('mute').click();
      e.target.textContent = document.getElementById('mute').textContent;
      e.target.blur();
    };
    /* 暗証番号 */
    let ncb = null,
      nv = '';
    $('keys').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '消', '0', '戻']
      .map((k) => `<button data-k="${k}">${k}</button>`)
      .join('');
    $('keys').onclick = (e) => {
      const k = e.target.dataset.k;
      k && npress(k);
    };
    function npress(k) {
      if (!ncb) return;
      if (k == '戻') return nend(null);
      if (k == '消') nv = nv.slice(0, -1);
      else if (nv.length < 4) nv += k;
      sfx.key();
      $('dsp').textContent = nv.padEnd(4, '_');
      if (nv.length == 4) {
        const v = nv;
        setTimeout(() => nend(v), 250);
      }
    }
    function nend(v) {
      if (!ncb) return;
      const f = ncb;
      ncb = null;
      hide('num');
      for (const k in K) K[k] = 0;
      f(v);
    }
    const code = () =>
      new Promise((f) => {
        nv = '';
        $('dsp').textContent = '____';
        show('num', 'flex');
        ncb = f;
      });
    /* ---------- 進行 ---------- */
    const S = { time: 0, sc: null, fade: 1, ft: 1, fs: 2, shake: 0, speed: 1 };
    let dlg = null,
      tasks = [];
    const wait = (s) => new Promise((f) => tasks.push({ t: s, f }));
    const fade = async (to, s = 0.5) => {
      S.ft = to;
      S.fs = 1 / s;
      await wait(s);
    };
    const go = (sc) => {
      $('hud').innerHTML = '';
      hide('log');
      S.sc = sc;
      $('root').classList.toggle('run', !!sc.ob);
      $('bA').textContent = sc.ob ? 'ジャンプ' : '決定';
      sc.init && sc.init();
    };
    const FACE = { 主人公: 'uma', サービスザンギョウ: 'zan' };
    const one = (s) =>
      new Promise((f) => {
        const i = s.indexOf('|'),
          n = i > 0 ? s.slice(0, i) : '',
          t = s.slice(i + 1),
          c = FACE[n];
        $('name').textContent = n ? `［${n}］` : '';
        $('txt').textContent = '';
        $('next').style.visibility = 'hidden';
        $('stage').classList.toggle('por', !!c);
        if (c) {
          const m = $('win').lastElementChild;
          m.src = 'a/horse.png';
          m.className = c;
          const b = S.sc && S.sc.bg;
          $('win').firstElementChild.style.backgroundImage = `url(a/${b || 'barn_n.png'})`;
        }
        show('box');
        dlg = { n: 0, t, f };
      });
    const say = async (...a) => {
      for (const s of a) await one(s);
      if (!dlg) {
        hide('box');
        $('stage').classList.remove('por');
      }
    };
    const ask = (s, ...op) =>
      new Promise((f) => {
        const e = $('cho');
        e.innerHTML = '';
        const p = document.createElement('p');
        p.textContent = s;
        e.append(p);
        dlg = { op, i: 0, f };
        op.forEach((t, i) => {
          const b = document.createElement('button');
          b.innerHTML = `<b>${i + 1}</b><span></span>`;
          b.lastChild.textContent = t;
          b.onclick = () => pickOp(i);
          b.onpointerenter = () => {
            dlg && dlg.op && ((dlg.i = i), mark());
          };
          e.append(b);
        });
        show('cho', 'flex');
        mark();
      });
    const mark = () =>
      $('cho')
        .querySelectorAll('button')
        .forEach((b, i) => b.classList.toggle('on', i == dlg.i));
    const pickOp = (i) => {
      if (!dlg || !dlg.op) return;
      const d = dlg;
      dlg = null;
      hide('cho');
      sfx.ok();
      d.f(i);
    };
    function dlgUp(dt) {
      const d = dlg;
      if (d.op) {
        const n = d.op.length;
        if (P.l) d.i = (d.i + n - 1) % n;
        if (P.r || P.d) d.i = (d.i + 1) % n;
        if (P.l || P.r || P.d) mark();
        if (P.a) pickOp(d.i);
        return;
      }
      const o = d.n | 0;
      d.n = Math.min(d.t.length, d.n + dt * 45);
      if ((d.n | 0) > o) {
        $('txt').textContent = d.t.slice(0, d.n | 0);
      }
      if (d.n >= d.t.length) $('next').style.visibility = 'visible';
      if (P.a) {
        if (d.n < d.t.length) {
          d.n = d.t.length;
          $('txt').textContent = d.t;
        } else {
          dlg = null;
          d.f();
        }
      }
    }
    const G = { deaths: 0, kinds: new Set(), met: 0 };
    /* 画面の上の文字：毎コマ同じ要素を使い回す */
    const el = (id, cls) => {
      let e = $(id);
      if (!e) {
        e = document.createElement('div');
        e.id = 'x' + id;
        if (cls) e.className = cls;
        $('hud').append(e);
      }
      return e;
    };
    const put = (id, cls, t, x, y) => {
      const e = el(id, cls);
      if (e.textContent != t) e.textContent = t;
      e.style.left = cl((x / W) * 100, 9, 91) + '%';
      e.style.top = (y / H) * 100 + '%';
      e.dataset.k = S.time;
      return e;
    };
    const sweep = () =>
      $('hud')
        .querySelectorAll('[data-k]')
        .forEach((e) => {
          if (+e.dataset.k != S.time) e.remove();
        });
    /* ---------- 記録の画面 ---------- */
    function card(o) {
      return new Promise((f) => {
        S.ft = 0;
        S.fs = 3;
        let t = 0;
        go({
          bg: 'barn_n.png',
          init() {
            const e = $('log');
            e.className = o.ok ? 'ok' : '';
            e.innerHTML = `<h2>${o.h || '死亡ログ'}</h2><dl><dt>種族</dt><dd>競走馬（オス）</dd><dt>生存</dt><dd>${o.d}</dd><dt>${o.cl || '死因'}</dt><dd>${o.c}</dd></dl><p>${o.m}</p><em>${o.b}</em>`;
            show('log');
          },
          up(dt) {
            t += dt;
            if (t > 0.8 && P.a) {
              sfx.ok();
              S.ft = 1;
              S.fs = 4;
              wait(0.3).then(() => {
                hide('log');
                f();
              });
            }
          },
          draw() {
            o.art(t);
          },
        });
      });
    }
    const dim = (n, x, a) => {
      sky(x, 0.08, 0);
      g.drawImage(I[n], -x, 0);
      g.fillStyle = `rgba(0,0,0,${a})`;
      g.fillRect(0, 0, W, H);
    };
    const truckArt = () => {
      dim('yard_n', 176, 0.35);
      spr(g, 'uma', 0, 80, 130, 1, 'yard');
    };
    const DEAD = {
      caught: {
        c: '見つかった',
        m: '守衛「なんだ、逃げるつもりだったのか？<br>……なわけないか。馬だしな」',
        a(t) {
          dim('barn_n', 150, 0.45);
          spr(g, 'uma', (t * 1.6) & 3, 60, FL + 6, 1, 'barn', 1);
          spr(g, 'tanaka', t & 1, 128, FL + 6, -1, 'barn', 1);
        },
      },
      carrot: {
        c: 'ニンジンにつられた',
        m: 'タダより高いものはない。<br>会社員時代に学んだはずだった。',
        a: truckArt,
      },
      zap: {
        c: '柵にさわった',
        m: '「さわるな」と書いてあると、さわりたくなる。元人間の悪いくせ。',
        a(t) {
          dim('yard_n', 376, 0.5);
          const b = calm || t % 0.7 < 0.35;
          spr(g, b ? 'bone' : 'uma', b ? 0 : 29, 66, FL, 1);
        },
      },
      time: { c: '時間切れ', m: '朝礼より早く、トラックが来た。', a: truckArt },
      chase: {
        c: '逃げきれなかった',
        m: '出口は見えていた。<br>あと少しだった。たぶん。',
        a(t) {
          sky(40, 0.08, 0);
          g.drawImage(I.strip_n, -100, 0);
          g.fillStyle = '#0008';
          g.fillRect(0, 0, W, H);
          spr(g, 'uma', 33 + ((t * 2) & 3), 76, FL + 8, 1, 'road', 1);
        },
      },
    };
    /* ---------- 空 ---------- */
    function sky(cx, v = 0.08, moon = 1) {
      g.fillStyle = '#101230';
      g.fillRect(0, 0, W, H);
      const o = R(cx * v) % 640;
      for (let i = 0; i < 3; i++) {
        const x = i * 320 - o;
        if (x > W || x < -320) continue;
        if (i % 2) {
          g.save();
          g.translate(x + 320, 0);
          g.scale(-1, 1);
          g.drawImage(I.sky, 0, 0);
          g.restore();
        } else g.drawImage(I.sky, x, 0);
      }
      moon && g.drawImage(I.moon, 150 - R(cx * 0.02), 14);
    }
    /* ---------- 脱出 ---------- */
    const HAYT = { barn: '#b09680', yard: '#62679a' },
      HAY = {},
      hayn = (r) => {
        if (HAY[r]) return HAY[r];
        const e = mk(I.hay_l.width, I.hay_l.height),
          x = e.getContext('2d');
        x.drawImage(I.hay_l, 0, 0);
        x.globalCompositeOperation = 'multiply';
        x.fillStyle = HAYT[r];
        x.fillRect(0, 0, e.width, e.height);
        x.globalCompositeOperation = 'destination-in';
        x.drawImage(I.hay_l, 0, 0);
        return (HAY[r] = e);
      };
    const WID = { barn: 580, office: 340, yard: 700 },
      PLACE = { barn: '馬房', office: '事務室', yard: '中庭' };
    const SPOT = {
      barn: [
        [215, 44],
        [475, 34],
      ],
      yard: [
        [120, 34],
        [384, 34],
      ],
      office: [],
    };
    async function escape() {
      bgm('esc');
      let T = 180,
        rm = 'barn',
        open = 0,
        latch = 0,
        freed = 0,
        tana = 1,
        beat = 0,
        tip = 0,
        dead = 0,
        knows = 0,
        gate = 0,
        doc = 0, // 処分リストをくわえているか
        bub = [];
      const gd = {
        barn: { n: 'tanaka', x: 440, dir: -1, a: 60, z: 515, w: 0, see: 0, ph: 0 },
        yard: { n: 'suzuki', x: 400, dir: 1, a: 178, z: 582, w: 0, see: 0, ph: 0 },
      };
      const p = { x: 215, dir: 1, ph: 0, mv: 0, yo: -18, cam: 55, hide: 0, busy: 0, items: [] };
      const stall = () => rm == 'barn' && Math.abs(p.x - 215) < 44,
        inSpot = () => SPOT[rm].some(([x, q]) => Math.abs(p.x - x) < q);
      const near = () => {
        let b = null,
          m = 99;
        const X = p.x + p.dir * 22;
        for (const i of p.items) {
          if (i.off && i.off()) continue;
          const q = Math.min(Math.abs(i.x - X), Math.abs(i.x - p.x) + 6);
          if (q < (i.r || 20) && q < m) {
            m = q;
            b = i;
          }
        }
        return b;
      };
      const bubble = (o, t, s = 2) => {
        bub = bub.filter((b) => b.o != o);
        bub.push({ o, t, s });
      };
      const to = async (q, x, d) => {
        p.busy = 1;
        se('door', 0.6);
        await fade(1, 0.2);
        rm = q;
        s.bg = q + '_n.png';
        p.x = x;
        p.dir = d;
        p.yo = 0;
        p.cam = cl(x - W / 2, 0, WID[q] - W);
        p.items = IT[q];
        await fade(0, 0.2);
        p.busy = 0;
      };
      const die = async (k) => {
        if (dead) return;
        dead = 1;
        bgm('');
        p.busy = 1;
        p.mv = 0;
        G.deaths++;
        G.kinds.add(k);
        if (k == 'carrot') ach(20);
        if (k == 'zap') ach(21);
        k == 'zap' ? sfx.zap() : k == 'carrot' ? se('gate', 0.7, 1.2) : k == 'caught' ? se('neigh', 0.5) : 0;
        se('harpdown', 0.5, 2.5);
        S.shake = 0.35;
        s.zap = k == 'zap';
        await wait(0.7);
        await fade(1, 0.3);
        if (k == 'time') return DONE({ ok: false });
        const d = DEAD[k];
        await card({
          d: '2年と ' + G.deaths + '回目の夜',
          c: d.c,
          m: d.m,
          art: d.a,
          b: '記憶を保って、やり直す　→ はい',
        });
        escape();
      };
      const IT = {
        barn: [
          {
            x: 95,
            r: 34,
            t: 'となりの馬房をのぞく',
            off: () => !open,
            act: async () => {
              await say(
                'ハンガクシールの馬房だ。……空っぽだ。',
                '「安いと気楽でいいぞ」が口ぐせの、優しい先輩だった。',
                '主人公|（今朝まで、ここにいたのに）',
              );
              zu(2);
            },
          },
          {
            x: 360,
            r: 34,
            t: 'サービスザンギョウと話す',
            off: () => freed || !open,
            act: async () => {
              if (G.met) await say('サービスザンギョウ|……なんだ。前にも会った気がするな。');
              else
                await say(
                  'サービスザンギョウ|……お前か。まだ起きてたのか。',
                  'サービスザンギョウ|脚をやった。昨日まで「うちのエース」だったのにな。朝のトラック、俺も乗るらしい。',
                );
              zu(3);
              const i = await ask(
                'サービスザンギョウを、どうする？',
                '一緒に逃げる（15秒つかう）',
                '先に行く',
              );
              if (i == 0) {
                T = Math.max(1, T - 15);
                freed = 1;
                ach(23);
                se('gate', 0.6, 1);
                if (G.met == 2) return say('サービスザンギョウ|門の外で会おう。');
                G.met = 2;
                await say(
                  'かんぬきを外した。',
                  'サービスザンギョウ|……残業に付き合ってくれるのか。裏から回る。門の外で会おう。',
                );
              } else {
                G.met = G.met || 1;
                await say('サービスザンギョウ|それでいい。お前は、定時で帰れ。');
              }
            },
          },
          { x: 22, r: 24, t: '事務室へ', off: () => !open, act: () => to('office', 292, -1) },
          { x: 551, r: 24, t: '中庭へ', off: () => !open, act: () => to('yard', 40, 1) },
        ],
        office: [
          { x: 314, r: 20, t: '馬房へ戻る', act: () => to('barn', 44, 1) },
          {
            x: 56,
            r: 26,
            t: 'シフト表を見る',
            act: () =>
              say(
                'シフト表だ。馬なのに読める。元会社員でよかった。',
                '馬房……田中（定時あがり）\n中庭……鈴木（定時あがり）',
                '主人公|ふたりとも、とっくに定時を過ぎてるぞ。',
              ),
          },
          {
            x: 136,
            r: 24,
            t: 'タイムカード',
            act: async () => {
              const i = await ask('誰のカードを押す？', '田中', '鈴木', 'やめる');
              if (i == 0) {
                if (!tana) return say('田中はもう帰った。');
                tana = 0;
                ach(18);
                se('basket', 0.7);
                gd.barn.leave = 1;
                await say(
                  'ガチャン。\n——キーンコーン、カーンコーン。',
                  '田中|あ、定時だ。お先でーす。',
                  '主人公|（帰るの早いな！）',
                );
              } else if (i == 1) {
                G.suzu = 1;
                await say(
                  '鈴木のカードは、もう押してある。',
                  '主人公|押してあるのに、まだ中庭にいる……。',
                  '主人公|……サービス残業だ。',
                  '主人公|（帰りたいのは、僕だけじゃないのか）',
                );
              }
            },
          },
          {
            x: 212,
            r: 20,
            t: 'パソコンを見る',
            act: () => {
              knows = 1;
              return say(
                '画面に、黄色いふせんが貼ってある。',
                '「門の暗証番号、1234は危険です！　変更しました → 1235」',
                '主人公|……どこの会社も一緒だな。',
              );
            },
          },
          {
            x: 256,
            r: 20,
            t: '書類を読む',
            off: () => doc,
            act: async () => {
              await say(
                '処分リスト。',
                'テイジデカエリタイ　走行：正常　健康：良好\n判定：不要',
                '主人公|正常で良好で、不要。',
                '主人公|……人事評価で見たやつだ。',
                'ほかにも、知っている名前が並んでいる。',
              );
              zu(4, 5);
              const i = await ask('この書類を、どうする？', 'くわえて持っていく', '置いていく');
              if (i == 0) {
                doc = 1;
                ach(22);
                se('basket', 0.6);
                bubble(p, '書類をくわえた', 1.8);
              }
            },
          },
        ],
        yard: [
          { x: 22, r: 22, t: '馬房へ戻る', act: () => to('barn', 530, -1) },
          {
            x: 236,
            r: 34,
            t: 'ニンジンを食べる',
            act: async () => {
              const i = await ask(
                'トラックの荷台に、つやつやのニンジンがある。罠のにおいがする。',
                '食べる',
                'がまんする',
              );
              if (i == 0) {
                p.x = 236;
                die('carrot');
              }
            },
          },
          {
            x: 489,
            r: 26,
            t: '「高圧電流　さわるな」',
            act: async () => {
              const i = await ask('「さわるな」と書いてある。', 'さわる', 'さわらない');
              if (i == 0) die('zap');
            },
          },
          {
            x: 606,
            r: 26,
            t: '門の暗証番号を押す',
            off: () => gate,
            act: async () => {
              p.busy = 1;
              const v = await code();
              p.busy = 0;
              if (v == null || dead) return;
              if (v == '1235') {
                gate = 0.01;
                p.busy = 1;
                se('gate', 0.6, 2);
                bubble(gd.yard, '！？', 2);
                await wait(1.6);
                sfx.spot();
                bubble(gd.yard, '馬が暗証番号を……！？', 2);
                await wait(1.7);
                await fade(1, 0.3);
                chase(freed, 180 - T, doc);
              } else {
                if (v == '1234') ach(19);
                sfx.bad();
                gd.yard.rush = 3.2;
                gd.yard.dir = 1;
                gd.yard.w = 0;
                await say(
                  'ブーッ。エラー音が中庭にひびいた。',
                  v == '1234'
                    ? '主人公|1234じゃないのか！ 意外としっかりしてるな……。'
                    : '主人公|まずい、見つかる！',
                );
              }
            },
          },
        ],
      };
      p.items = IT.barn;
      const grd = (q, dt) => {
        if (q.gone) return;
        if (q.leave) {
          q.dir = 1;
          q.x += 64 * dt;
          q.ph = (q.ph + dt * 1.9) % 1;
          q.mv = 1;
          if (q.x > 548) q.gone = 1;
          return;
        }
        const tired = q.n == 'suzuki',
          here = gd[rm] == q,
          sp = q.rush > 0 ? 84 : tired ? 23 : 33;
        if (q.rush > 0) {
          q.rush -= dt;
          q.w = 0;
        }
        const dx = (p.x - q.x) * q.dir,
          safe = !here || p.busy || (p.hide && inSpot()) || (!open && !latch);
        if (!safe && ((dx > -6 && dx < (tired ? 104 : 116)) || Math.abs(dx) < 14)) {
          if (!q.see) {
            sfx.spot();
            bubble(q, '！', 1);
          }
          q.see += dt;
          q.mv = 0;
          if (q.see > 0.85) die('caught');
          return;
        }
        q.see = Math.max(0, q.see - dt * 1.5);
        if (q.w > 0) {
          q.w -= dt;
          q.mv = 0;
          if (q.w <= 0) q.dir *= -1;
          return;
        }
        q.mv = 1;
        q.x += q.dir * sp * dt;
        q.ph = (q.ph + (dt * sp) / 30) % 1;
        if ((q.dir > 0 && q.x > q.z) || (q.dir < 0 && q.x < q.a)) {
          q.w = rnd(1.2, 2);
          if (here && tired && Math.random() < 0.7)
            bubble(q, pick(['はぁ……', '帰りたい……', 'なんで俺だけ……']), 1.8);
        }
      };
      /* 同じ部屋を「夜の色」と「照らされた色」で二度描く */
      const world = (c, lit) => {
        const x = R(p.cam),
          e = lit ? '_l' : '_n',
          q = gd[rm];
        if (rm == 'yard' && !lit) sky(x);
        c.drawImage(I[rm + e], -x, 0);
        if (rm == 'barn') {
          if (!freed) {
            spr(c, 'zan', uma({ limp: 1 }), 352 - x, FL - 18, 1, 'barn', lit);
            c.drawImage(I['door' + e], 310 - x, 80);
          }
          c.drawImage(I['door' + e], 45 - x, 80);
        }
        if (rm == 'yard') c.drawImage(I['gate' + e], 627 - x, R(38 - gate * 84));
        const me = () => {
          if (s.zap && S.time % 0.2 < 0.1) spr(c, 'bone', 0, p.x - x, FL + p.yo, p.dir);
          else spr(c, 'uma', uma({ mv: p.mv, ph: p.ph, eat: p.hide }), p.x - x, FL + p.yo, p.dir, rm, lit);
        };
        const him = () => {
          if (q && !q.gone) spr(c, q.n, hito(q), q.x - x, FL + 14, q.dir, rm, lit);
        };
        if (p.hide && !stall()) {
          me();
          hay(c, e, x);
          him();
        } else {
          me();
          if (!open) c.drawImage(I['door' + e], 165 - x, 80);
          hay(c, e, x);
          him();
        }
      };
      const hay = (c, e, x) => {
        if (rm == 'office') return;
        for (const v of rm == 'barn' ? [475] : [120, 384]) {
          const h = hays(e);
          c.drawImage(h, v - 56 - x, 103);
          c.drawImage(h, v - 10 - x, 103);
          c.drawImage(h, v - 78 - x, 113);
          c.drawImage(h, v - 33 - x, 114);
          c.drawImage(h, v + 12 - x, 113);
        }
      };
      const hays = (e) => (e == '_n' ? hayn(rm) : I.hay_l);
      const s = {
        bg: 'barn_n.png',
        p,
        gd,
        get T() {
          return T;
        },
        set T(v) {
          T = v;
        },
        get rm() {
          return rm;
        },
        get open() {
          return open;
        },
        near,
        init() {
          el('cd').innerHTML = '処分まで <b></b>';
          el('aim').innerHTML = '<span></span><b></b>';
          el('act').innerHTML = '<div></div><div></div>';
        },
        up(dt) {
          if (dead) return;
          if (!p.busy) T -= dt;
          if (T <= 0) {
            T = 0;
            return die('time');
          }

          p.mv = 0;
          if (!p.busy) {
            const h = p.hide;
            p.hide = K.d && inSpot() ? 1 : 0;
            if (p.hide && !h && !tip) {
              tip = 1;
              bubble(p, 'ひひーん（棒読み）', 1.8);
            }
            if (!open) {
              if (K.a && !p.hide) {
                latch += dt;
                if (((latch * 6) | 0) != (((latch - dt) * 6) | 0)) sfx.latch();
                if (latch > 1.8) {
                  open = 1;
                  se('gate', 0.6, 0.8);
                  bubble(p, '開いた！', 1.2);
                  P.a = 0;
                }
              } else latch = Math.max(0, latch - dt * 0.6);
            } else if (!p.hide) {
              const d = K.r - K.l;
              if (d) {
                p.mv = 1;
                p.dir = d;
                p.x = cl(p.x + d * 75 * dt, 36, WID[rm] - (rm == 'yard' ? 84 : 34));
                const o = p.ph;
                p.ph = (p.ph + dt * 1.5) % 1;
                if (((o * 4) | 0) != ((p.ph * 4) | 0)) sfx.hoof();
              }
              if (P.a) {
                const n = near();
                if (n) {
                  p.mv = 0;
                  n.act();
                }
              }
            }
            const ty = !open || (p.hide && stall()) ? -18 : p.hide ? 4 : 0;
            p.yo += cl(ty - p.yo, -70 * dt, 70 * dt);
          }
          p.cam += (cl(p.x - W / 2 + (open ? p.dir * 20 : 0), 0, WID[rm] - W) - p.cam) * Math.min(1, dt * 6);
          for (const q in gd) grd(gd[q], dt);
          if (gate) gate = Math.min(1, gate + dt * 0.5);
          bub = bub.filter((b) => (b.s -= dt) > 0);
        },
        draw() {
          world(g, 0);
          const q = gd[rm],
            x = R(p.cam);
          if (q && !q.gone) {
            L.clearRect(0, 0, W, H);
            world(L, 1);
            M.clearRect(0, 0, W, H);
            stamp(LAMP, q.x - x + q.dir * 17, FL - 26, q.dir);
            L.globalCompositeOperation = 'destination-in';
            L.drawImage(mc, 0, 0);
            L.globalCompositeOperation = 'source-over';
            g.drawImage(lc, 0, 0);
            if (q.see > 0) {
              const X = R(q.x - x) - 14;
              g.fillStyle = '#000';
              g.fillRect(X, 88, 28, 5);
              g.fillStyle = '#ff2a1a';
              g.fillRect(X + 1, 89, R(26 * Math.min(1, q.see / 0.85)), 3);
            }
          }
          if (!open && latch > 0) {
            const X = R(p.x - x) - 30;
            g.fillStyle = '#000';
            g.fillRect(X, 66, 60, 7);
            g.fillStyle = '#ffd45a';
            g.fillRect(X + 1, 67, R((58 * latch) / 1.8), 5);
          }
          if (T < 30) {
            g.fillStyle = `rgba(190,0,0,${0.12 + 0.06 * sin(S.time * 3)})`;
            g.fillRect(0, 0, W, H);
          }
        },
        hud() {
          const z = Math.ceil(T),
            c = $('cd'),
            x = p.cam;
          c.className = T < 30 ? 'hot' : '';
          c.lastChild.textContent = `0${(z / 60) | 0}:${String(z % 60).padStart(2, '0')}`;
          const a = $('aim');
          a.firstChild.textContent = PLACE[rm];
          a.lastChild.textContent = !open
            ? '馬房から出る'
            : gate
              ? '走れ！'
              : !knows
                ? '門の暗証番号を探す'
                : '中庭の門をあける';
          const act = $('act');
          act.style.display = dlg || dead || p.busy ? 'none' : '';
          if (!dlg && !dead) {
            if (rm == 'barn')
              [
                ['ハンガクシール', 95],
                ['テイジデカエリタイ', 215],
                ['サービスザンギョウ', 360],
              ].forEach(([n, v], i) => {
                if (Math.abs(p.x - v) < 62) put('tag' + i, 'tag', n, v - x, 64);
              });
            const n = near();
            act.firstChild.textContent = !open
              ? '［決定 長押し］かんぬきを外す'
              : n && !p.hide
                ? '［決定］' + n.t
                : '';
            const l = act.lastChild;
            l.className = p.hide ? 'on' : '';
            l.textContent = !open
              ? p.hide
                ? 'ふつうの馬のふりをしている'
                : TOUCH
                    ? '守衛が来たら ［隠れる］ふつうの馬のふり'
                    : '守衛が来たら ［↓］ふつうの馬のふり'
              : inSpot()
                ? p.hide
                  ? '隠れている'
                  : TOUCH
                    ? '［隠れる］を押している間、隠れる'
                    : '［↓］隠れる'
                : !G.deaths && T > 172
                  ? '［←］［→］歩く'
                  : '';
          }
          bub.forEach((b, i) => {
            if (dlg || (b.o != p && gd[rm] != b.o)) return;
            put(
              'bub' + i + (b.t[0] == '！' ? 'h' : ''),
              'bub' + (b.t[0] == '！' ? ' hot' : ''),
              b.t,
              b.o.x - x,
              b.o == p ? 84 : 86,
            );
          });
          sweep();
        },
      };
      window.ESC.s = s;
      go(s);
      await fade(0, 0.4);
    }
    /* ---------- 逃走 ---------- */
    async function chase(fr, used, doc) {
      bgm('run');
      let x = 0,
        t = 0,
        y = 0,
        vy = 0,
        ph = 0,
        inv = 0,
        gap = 62,
        done = 0,
        msg = 'さあ始まりました、人生最後の直線！ 逃げるテイジデカエリタイ！',
        mi = 0,
        zx = -150, // サービスザンギョウの位置（主人公からの差）
        zy = 0, // 飛んでいる高さ
        zv = 0,
        next = 330,
        dust = [];
      const LEN = 4500,
        ob = [];
      while (next < LEN - 380) {
        ob.push({ x: next, k: Math.random() < 0.5 ? 0 : 1, y: 0 });
        next += rnd(170, 262);
      }
      const ML = fr
        ? [
            '後ろから来たのは……サービスザンギョウ！',
            'サービスザンギョウが止まらない！ サービスザンギョウが止まらない！',
            '脚の痛みなど関係ない！ 今日だけは、自分のための残業だ！',
            'テイジデカエリタイ、もう誰にも止められない！ 帰れ！ 帰れーー！',
          ]
        : [
            '追うのは鈴木の軽トラ！ 鈴木、まだ帰れない！',
            'テイジデカエリタイ、柵を越える！ 就業規則も越えていく！',
            '速い！ これは自己ベスト！ しかし、記録係はいません！',
            '明かりが見えた！ 帰れる！ 帰れるぞ、テイジデカエリタイ！',
          ];
      const HX = 124;
      se('brake', 0.5);
      const world = (c, lit) => {
        const e = lit ? '_l' : '_n',
          cx = x - HX;
        const o = ((R(cx) % 640) + 640) % 640;
        for (let i = 0; i < 2; i++) c.drawImage(I['strip' + e], i * 640 - o, 0);
        for (const b of ob) {
          const X = R(b.x - cx);
          if (X < -60 || X > W + 60) continue;
          if (b.h) {
            b.y -= 2;
            c.save();
            c.translate(X, FL - 10 + b.y * 0.4);
            c.rotate(-b.y * 0.03);
            c.drawImage(I[(b.k ? 'barrier' : 'crate') + e], -18, -30);
            c.restore();
          } else c.drawImage(I[(b.k ? 'barrier' : 'crate') + e], X - 18, FL - (b.k ? 34 : 32));
        }
        const TX = R(96 - gap * 0.9 + sin(t * 22) * 0.6);
        c.drawImage(I['truck' + e], TX - 112, FL - 62 + ((t * 14) & 1));
        if (fr) spr(c, 'zan', zy < 0 ? leap(zv) : gal(ph + 0.4), HX + zx, FL - 7 + zy, 1, 'road', lit);
        if (!(inv && ((inv * 10) | 0) % 2 && !calm))
          spr(c, 'uma', y < 0 ? leap(vy) : gal(ph), HX, FL + 3 + y, 1, 'road', lit);
      };
      const s = {
        bg: 'strip_n.png',
        get x() {
          return x;
        },
        ob,
        get y() {
          return y;
        },
        get zan() {
          return [x + zx, zy];
        },
        init() {
          el('run').innerHTML = '<i></i><s>街</s>';
          el('live').innerHTML = '<b>実況</b>　<span></span>';
          el('act').innerHTML = `<div>${TOUCH ? '画面を押して、ジャンプ' : '［決定］でジャンプ'}</div><div></div>`;
          $('act').style.bottom = 'auto';
          $('act').style.top = '22%';
        },
        up(dt) {
          t += dt;
          if (done) {
            x += (done == 1 ? 120 : 60) * dt;
            ph = (ph + dt * 1.4) % 1;
            y = Math.min(0, y + 120 * dt);
            zy = Math.min(0, zy + 120 * dt);
            return;
          }
          inv = Math.max(0, inv - dt);
          const v = inv > 0.7 ? 84 : 165;
          x += v * dt;
          gap = Math.min(82, gap + (v > 100 ? 3.2 : -22) * dt);
          const o = ph;
          ph = y < 0 ? 0.02 : (ph + (v * dt) / 109) % 1;
          if ((P.a || P.r) && y >= 0) {
            vy = -283;
            sfx.hoof(0.9);
          }
          vy += 747 * dt * (K.a || K.r ? 0.82 : 1.25);
          y += vy * dt;
          if (y > 0) {
            y = 0;
            vy = 0;
          }
          if (y == 0 && ((ph * 4) | 0) != ((o * 4) | 0)) sfx.hoof();
          if (fr && t > 2) zx = Math.min(-34, zx + 40 * dt);
          if (fr) {
            /* サービスザンギョウも、障害物の手前で自分で飛ぶ */
            const me2 = x + zx;
            if (zy >= 0 && ob.some((b) => !b.h && b.x - me2 > 40 && b.x - me2 < 66)) zv = -283;
            zv += 747 * dt;
            zy = Math.min(0, zy + zv * dt);
            if (zy >= 0) zv = 0;
          }
          for (const b of ob)
            if (!b.h && Math.abs(b.x - x - 8) < 20 && y > -17 && !inv) {
              b.h = 1;
              inv = 1.2;
              gap -= fr ? 8 : 14;
              S.shake = 0.25;
              se('punch', 0.6);
              sfx.bad();
            }
          const q = ((x / LEN) * 4.6) | 0;
          if (q > mi && mi < 4) {
            msg = ML[mi];
            mi = q;
          }
          if (gap < 18) {
            done = 2;
            bgm('');
            G.deaths++;
            G.kinds.add('chase');
            (async () => {
              se('brake', 0.7);
              se('harpdown', 0.5, 2.5);
              await fade(1, 0.5);
              await card({
                d: '2年と ' + G.deaths + '回目の夜',
                c: DEAD.chase.c,
                m: DEAD.chase.m,
                art: DEAD.chase.a,
                b: '逃げるところから　→ はい',
              });
              chase(fr, used, doc);
            })();
          }
          if (x > LEN) {
            done = 1;
            (async () => {
              await wait(0.9);
              await fade(1, 0.6);
              ending(fr, used, doc);
            })();
          }
        },
        draw() {
          sky(x - HX, 0.04);
          g.fillStyle = '#17171f';
          g.fillRect(0, 150, W, 30);
          for (const c of [g, L]) {
            c == L && c.clearRect(0, 0, W, H);
            c.save();
            c.translate(0, -24);
            world(c, c == L);
            c.restore();
          }
          M.clearRect(0, 0, W, H);
          stamp(HEAD, 96 - gap * 0.9 - 6, FL - 46, 1);
          L.globalCompositeOperation = 'destination-in';
          L.drawImage(mc, 0, 0);
          L.globalCompositeOperation = 'source-over';
          g.drawImage(lc, 0, 0);
        },
        hud() {
          $('run').firstChild.style.left = cl(x / LEN, 0, 1) * 98 + '%';
          $('live').lastChild.textContent = msg;
          $('act').style.display = t < 3.5 ? '' : 'none';
        },
      };
      window.ESC.s = s;
      go(s);
      await fade(0, 0.4);
    }
    /* ---------- 結末 ----------
       逃げ切ったあとの行き先で、三つに分かれる。
       「鈴木のところへ戻る」は、次の三つがそろった時だけ選べる。
         fr     … サービスザンギョウと一緒に逃げた
         doc    … 処分リストをくわえて持ってきた
         G.suzu … 鈴木のタイムカードを見た */
    async function ending(fr, used, doc) {
      bgm('');
      let ph = 0,
        hx = -70,
        tx = -130, // 軽トラ
        kx = null; // 鈴木
      const s = {
        bg: 'road.jpg',
        truck: 0,
        turn: 1,
        up(dt) {
          ph = (ph + dt * 1.1) % 1;
          const goal = s.truck ? 236 : 168;
          s.mv = hx < goal;
          hx = Math.min(goal, hx + 55 * dt);
          if (s.truck) tx = Math.min(44, tx + 90 * dt);
          if (kx != null) {
            s.kmv = kx < 136;
            kx = Math.min(136, kx + 30 * dt);
          }
        },
        draw() {
          g.drawImage(I.road, 0, 0, W, H);
          const m = s.mv;
          if (s.truck) g.drawImage(I.truck_n, R(tx) - 58, FL - 60);
          if (fr)
            spr(
              g,
              'zan',
              m ? uma({ mv: 1, ph: (ph + 0.3) % 1 }) : uma({ limp: 1 }),
              hx - (s.truck ? 34 : 72),
              FL + (s.truck ? 2 : 8),
              s.turn,
              'road',
            );
          if (kx != null) spr(g, 'suzuki', hito({ mv: s.kmv, ph }), kx, FL + 14, 1, 'road', 1);
          spr(g, 'uma', uma({ mv: m, ph }), hx, FL + 14, s.turn, 'road');
        },
      };
      window.ESC.s = s;
      go(s);
      await fade(0, 0.6);
      await wait(4.6);
      await say(
        '主人公|（……逃げ切った）',
        ...(fr ? ['サービスザンギョウ|……やっと、残業が終わったな。'] : []),
        '主人公|（さて。……どこへ帰ればいいんだ？）',
      );
      const way = ['人間のころに通った、あの店へ', '行けるところまで、走る'];
      if (fr && doc && G.suzu) {
        s.truck = 1;
        se('brake', 0.4);
        await wait(2.2);
        s.turn = -1;
        kx = 92;
        await wait(1.8);
        await say('うしろで、軽トラが止まった。\n降りてきたのは、守衛の鈴木だった。');
        way.push('鈴木のところへ、戻る');
      }
      const i = await ask('どこへ行こう？', ...way);
      let end = 'run';
      if (i == 2) end = await home();
      else {
        await fade(1, 0.8);
        if (i == 0) end = await shop(fr);
        if (end == 'run') await caught(fr);
      }
      DONE({ ok: true, end, used: R(used), fr, deaths: G.deaths });
    }
    /* 文字だけのニュース */
    const news = (head, ...lines) =>
      new Promise((f) => {
        let t = 0,
          e = 0;
        go({
          init() {
            el('news').innerHTML =
              `<small>翌朝のニュース</small><h2>${head}</h2>${lines.map((x) => `<p>${x}</p>`).join('')}<em>▼</em>`;
            S.ft = 0;
            S.fs = 2;
          },
          up(dt) {
            t += dt;
            if (t > 1 && P.a && !e) {
              e = 1;
              S.ft = 1;
              S.fs = 3;
              wait(0.6).then(f);
            }
          },
          draw() {
            g.fillStyle = '#000';
            g.fillRect(0, 0, W, H);
          },
        });
      });
    /* 結末：捕まる */
    const caught = (fr) => {
      const two = fr ? '二頭' : '一頭';
      return news(
        `逃げた競走馬${two}、捕まる`,
        `きのうの夜、牧場から競走馬${two}が逃げ出した。<br>馬は街を五時間ほど走り、けさ七時すぎに捕まった。<br>けが人はいない。`,
        '馬は、元の牧場に戻された。',
      );
    };
    /* 結末：半額弁当。食べずに出たら「捕まる」へ */
    async function shop(fr) {
      const s = {
        bg: 'shop.png',
        ben: 0,
        eat: 0,
        up() {},
        draw() {
          g.drawImage(I.shop, 0, 0, W, H);
          if (fr) spr(g, 'zan', uma({ limp: 1 }), 92, FL + 10, 1, 'barn', 1);
          spr(g, 'uma', uma({ eat: s.eat }), 168, FL + 16, 1, 'barn', 1);
          if (s.ben) {
            g.fillStyle = '#000b';
            g.fillRect(0, 0, W, H);
            g.drawImage(I.bento, 106, s.ben == 2 ? 0 : 22);
          }
        },
      };
      window.ESC.s = s;
      go(s);
      se('door', 0.6);
      await fade(0, 0.6);
      await say(
        '自動ドアは、馬でもふつうに開いた。',
        '店員|「いらっしゃいませー」',
        '主人公|（こっちを見てもいない。……変わってないな）',
        ...(fr ? ['サービスザンギョウ|……床が、すべるな。ここ。'] : []),
      );
      s.ben = 1;
      await say(
        '棚に、弁当がひとつだけ残っていた。\n半額シールが貼ってある。',
        '主人公|（人間だったころは、「今日はいいや」と通りすぎた）',
      );
      s.ben = 2;
      const i = await ask('売れ残りの、半額弁当。', '食べる', '今日も、通りすぎる');
      s.ben = 0;
      if (i == 1) {
        ach(26);
        await say('主人公|（……今日は、いいや）', '弁当は、棚に残ったままだった。');
        await fade(1, 0.8);
        return 'run';
      }
      s.eat = 1;
      se('basket', 0.7);
      await wait(1.8);
      s.eat = 0;
      await say(
        '主人公|……普通に、うまい。',
        ...(fr ? ['サービスザンギョウ|一口くれ。', '主人公|残業代だ。'] : []),
        '店員|「あ、それ。あと五分で捨てるとこだったんで、助かります」',
        '店員が、はじめて顔を上げた。',
        '店員|「…………馬？」',
        '主人公|ひひーん（棒読み）',
      );
      await fade(1, 0.8);
      await news(
        '馬、半額弁当を完食',
        `きのうの夜、スーパーに競走馬${fr ? '二頭' : '一頭'}が来店した。<br>馬は、売れ残りの弁当を一つ食べた。<br>店員は「お会計がまだです」と話している。`,
        `牧場の返事は「もういらない馬だ」。店長が買い取った。<br>値段は、${fr ? '二頭とも' : ''}半額だった。`,
      );
      return 'half';
    }
    /* トゥルーエンド：鈴木のところへ戻る */
    async function home() {
      await say(
        '鈴木|「……いた」',
        '鈴木|「連れて帰れって言われてるんだ。……俺も、まだ帰ってないんだけどな」',
        '主人公|（タイムカードは、押してあったのにな）',
        '僕は、くわえてきた書類を、鈴木の足もとに置いた。',
        '鈴木|「走行、正常。健康、良好。判定……不要？」',
        '鈴木|「なんだこれ。どこも悪くないじゃないか」',
        '鈴木|「……俺の評価シートも、こんなだったな」',
        '鈴木の電話が鳴った。牧場からだった。\n鈴木は、出なかった。',
        '鈴木|「……帰るか」',
        'サービスザンギョウ|……どこに？',
        '鈴木|「うち、実家も牧場なんだ。山しかないけど」',
      );
      await fade(1, 1);
      let ph = 0,
        go5 = 0,
        x = 0;
      const s = {
        bg: 'farm.png',
        up(dt) {
          if (go5) {
            ph = (ph + dt * 1.1) % 1;
            x += 34 * dt;
          }
        },
        draw() {
          g.drawImage(I.farm, 0, 0, W, H);
          spr(g, 'zan', go5 ? uma({ mv: 1, ph: (ph + 0.4) % 1 }) : uma({ eat: 1 }), 78 + x, FL + 2, 1);
          spr(g, 'uma', uma({ mv: go5, ph }), 168 + x, FL + 16, 1);
          spr(g, 'suzuki', hito({ mv: go5, ph }), 262 + x, FL + 14, go5 ? 1 : -1);
          /* 夕方の色 */
          g.globalCompositeOperation = 'multiply';
          g.fillStyle = '#ffb27a';
          g.fillRect(0, 0, W, H);
          g.globalCompositeOperation = 'source-over';
        },
      };
      window.ESC.s = s;
      go(s);
      bgm('farm');
      await fade(0, 1);
      await say(
        '〜それから〜',
        '鈴木は守衛をやめて、僕たちを正式に引き取った。\n退職金は、ほとんど馬二頭に消えたらしい。',
        'ここには、ゲージがない。\n何着だったかを聞く人も、いない。',
        'サービスザンギョウは脚を治して、毎日昼まで寝ている。',
        '夕方五時。町のチャイムが鳴った。',
        '鈴木|「おーい、五時だぞー。テイジデカエリタイー」',
        '主人公|（……はじめて、名前のとおりになった）',
        '鈴木|「帰るぞー」',
      );
      go5 = 1;
      await wait(2.6);
      await fade(1, 1.2);
      return 'true';
    }
    /* ---------- 繰り返し ---------- */
    let fd = -1;
    function step(dt) {
      S.time += dt;
      const f = S.ft - S.fade;
      S.fade += cl(f, -dt * S.fs, dt * S.fs);
      S.shake = Math.max(0, S.shake - dt);
      if (dlg) dlgUp(dt);
      else if (S.sc) S.sc.up(dt);
      const q = tasks;
      tasks = [];
      for (const t of q) {
        t.t -= dt;
        if (t.t <= 0) t.f();
        else tasks.push(t);
      }
      for (const k in P) P[k] = 0;
    }
    function draw() {
      if (!S.sc) return;
      S.sc.draw();
      S.sc.hud && S.sc.hud();
      const k = S.shake && !calm ? R(rnd(-3, 3)) : 0;
      $('cv').style.transform = k ? `translate(${k * 0.3}%,${k * 0.3}%)` : '';
      const a = Math.ceil(S.fade * 6) / 6;
      if (a != fd) {
        fd = a;
        $('veil').style.opacity = a;
      }
    }
    let lt = 0;
    function loop(n) {
      if (!ON) return;
      const dt = Math.min(0.05, (n - lt) / 1000 || 0.016);
      lt = n;
      for (let i = 0; i < S.speed; i++) step(dt);
      draw();
      requestAnimationFrame(loop);
    }
    let ON = false,
      DONE = () => {},
      ready;
    window.ESC = {
      S,
      G,
      K,
      P,
      escape,
      chase,
      ending,
      step,
      get dlg() {
        return dlg;
      },
      get num() {
        return ncb;
      },
      npress,
    };
    const LIST = [
      'barn_n',
      'barn_l',
      'office_n',
      'office_l',
      'yard_n',
      'yard_l',
      'strip_n',
      'strip_l',
      'road',
      'door_n',
      'door_l',
      'hay_l',
      'gate_n',
      'gate_l',
      'truck_n',
      'truck_l',
      'crate_n',
      'crate_l',
      'barrier_n',
      'barrier_l',
      'sky',
      'moon',
      'uma',
      'zan',
      'bone',
      'tanaka',
      'suzuki',
      'shop',
      'farm',
      'bento',
    ];
    return {
      load: () => ready || (ready = Promise.all(LIST.map(img))),
      async play() {
        await this.load();
        $('mute').textContent = document.getElementById('mute').textContent;
        G.deaths = 0;
        G.kinds = new Set();
        G.met = 0;
        G.suzu = 0;
        S.fade = S.ft = 1;
        ON = true;
        $('root').classList.add('on');
        requestAnimationFrame((n) => {
          lt = n;
          loop(n);
        });
        const r = await new Promise((f) => {
          DONE = f;
          escape();
        });
        await wait(0.1);
        ON = false;
        dlg = null;
        hide('box');
        $('hud').innerHTML = '';
        $('root').classList.remove('on');
        return r;
      },
    };
  })();
  /* ---------- 物語（シナリオ構成版） ---------- */
  async function title() {
    hush();
    bgm('');
    unskip();
    hide('box');
    hide('cho');
    hide('gauge');
    hide('stat');
    fgs();
    bg('earth');
    $('veil').style.opacity = 0;
    const S = sv.s && CHAP[sv.s.k] ? sv.s : null,
      list = [...(S ? ['つづきから'] : []), 'はじめる', '場面を選ぶ', '記録', 'クレジット'];
    const pick1 =
      list[
        await panel(
          `<img class="logo" src="a/logo.png" alt="SELECT"><div class="r">${list.map((t, i) => `<button${i ? '' : ' class="go"'}>${t}</button>`).join('')}</div>`,
          'earth',
          'ttl',
        )
      ];
    /* はじめから遊ぶと、前のセーブに上書きされる */
    const sure = async () =>
      !S ||
      (await panel(
        `<p class="pl">前のセーブ（${CHAP[S.k]}）は、消えます。<br>よろしいですか？</p><div class="r"><button>はい</button><button>いいえ</button></div>`,
      )) == 0;
    if (pick1 == 'つづきから') {
      hide('pan');
      fresh();
      Object.assign(G, S.g);
      gset();
      show('gauge');
      return { reborn, debut, maiden1, maiden2, class1, glory, doom }[S.k]();
    }
    if (pick1 == 'はじめる') {
      if (!(await sure())) return title();
      hide('pan');
      fresh();
      return prologue();
    }
    if (pick1 == '場面を選ぶ') {
      const k = await panel(
        '<h2 class="pl">場面を選ぶ</h2><button style="width:14em">プロローグ</button><button style="width:14em">転生と牧場</button><button style="width:14em">調教とデビュー戦</button><button style="width:14em">死のカウントダウン</button><button class="go">もどる</button>',
      );
      if (k == 4 || !(await sure())) return title();
      hide('pan');
      fresh();
      return [prologue, reborn, debut, doom][k]();
    }
    if (pick1 == '記録') {
      await records();
      return title();
    }
    await panel(
      `<div class="sheet"><h2>クレジット</h2><p>シナリオ：中村　システム：吉村　サウンド：藤島<br>ビジュアル：芝田、髙畠</p><p><small>効果音：<a href="https://otologic.jp/" target="_blank" rel="noopener">OtoLogic</a>（CC BY 4.0）ほか、チームの効果音フォルダより<br>BGM：FreePD（CC0）より Barnville、Adventures of Flying Jack、Heroic Adventure、Horror Suspense、Patron Saint of Heists、Jethro on the Run<br>フォント：DotGothic16（SIL Open Font License）</small></p></div><button class="go">もどる</button>`,
    );
    return title();
  }
  /* ---------- 記録：結末・図鑑・実績 ---------- */
  async function records() {
    for (;;) {
      const i = await panel(
        `<h2 class="pl">記録</h2><button style="width:19em">結末　${sv.e.length} / ${ENDS.length}</button><button style="width:19em">「いらない理由」図鑑　${sv.z.length} / ${ZU.length}</button><button style="width:19em">実績　${sv.a.length} / ${ACH.length}</button><button class="go">もどる</button>`,
      );
      if (i == 3) return;
      if (i == 0)
        await panel(
          `<div class="sheet sm ends"><h2>結末一覧　${sv.e.length} / ${ENDS.length}</h2><dl>${ENDS.map(([h, c, q], j) => (sv.e.includes(j) ? `<dt>${h}</dt><dd>${c}</dd>` : `<dt class="dim">？？？</dt><dd>ヒント：${q}</dd>`)).join('')}</dl></div><button class="go">もどる</button>`,
        );
      if (i == 1) await zukan();
      if (i == 2) {
        const per = 10,
          all = Math.ceil(ACH.length / per),
          cups = [3, 2, 1, 0]
            .map((c) => `<i class="cup c${c}"></i>${sv.a.filter((i) => ACH[i][2] == c).length}`)
            .join('　');
        for (let pg = 0; ; pg = (pg + 1) % all) {
          const li = ACH.slice(pg * per, pg * per + per).map(([name, what, c, hint], j) =>
            sv.a.includes(pg * per + j)
              ? `<li><i class="cup c${c}"></i><div>${name}<small>${what}</small></div></li>`
              : `<li class="dim"><i class="cup c4"></i><div>？？？<small>${hint}</small></div></li>`,
          );
          const k = await panel(
            `<div class="sheet sm achs"><h2>実績　${sv.a.length} / ${ACH.length}<small>${cups}</small></h2><ul>${li.join('')}</ul></div><div class="r"><button class="go">もどる</button><button>次のページ（${pg + 1} / ${all}）</button></div>`,
          );
          if (k == 0) break;
        }
      }
    }
  }
  async function zukan() {
    for (;;) {
      const has = ZU.map((_, i) => i).filter((i) => sv.z.includes(i));
      const k = await panel(
        `<div class="sheet sm zu"><h2>「いらない理由」図鑑　${has.length} / ${ZU.length}</h2><ul>${ZU.map((z, i) => (sv.z.includes(i) ? `<li><button>${z[0]}</button></li>` : `<li class="dim">？ ${z[4]}</li>`)).join('')}</ul></div><button class="go">もどる</button>`,
      );
      if (k >= has.length) return;
      const [n, st, why, man] = ZU[has[k]];
      await panel(
        `<div class="sheet zd"><h2 class="bad">処分リスト</h2><dl><dt>名前</dt><dd>${n}</dd><dt>状態</dt><dd>${st}</dd><dt>判定</dt><dd>不要</dd><dt>理由</dt><dd>${why}</dd></dl><p><small>人間の事情</small><br>${man.replace('\n', '<br>')}</p></div><button class="go">もどる</button>`,
      );
    }
  }
  async function prologue() {
    hide('pan');
    $('veil').style.opacity = 1;
    bg('road');
    const w = se('walk', { loop: true, vol: 0.7 });
    await veil(0, 0.8);
    await talk(
      '主人公|「あー……今日も会社だるかったな。酒でも買って帰ろ」',
      '上司に理不尽に怒鳴られ、身も心もボロボロの26歳のしがないサラリーマン。それが僕だ。',
      '「明日、急に会社が爆発してないかなぁ」\nなんて不謹慎な妄想をするのが、毎日の日課だった。',
    );
    hush('walk');
    se('door');
    await to('shop');
    await talk(
      '店員|「いらっしゃいませー」',
      '棚のすみに、売れ残りの弁当がひとつ。\n半額シールが貼ってある。',
      '主人公|（……今日はいいや）',
      () => {
        se('basket');
      },
      '主人公|「すいません、これでお願いします」',
      '店員|「ありがとうございましたー」',
    );
    se('door');
    await to('road');
    se('can');
    await wait(1);
    se('drink');
    await talk(
      '主人公|「プハー！　やっぱり仕事終わりの一杯は最高だな……！」',
      '冷えたビールを喉に流し込み、今日一番の幸せを噛み締めていた、その時。\n背後から、耳を突き刺すような不穏な音が聞こえてきた。',
    );
    se('brake');
    await wait(1);
    se('punch');
    se('fall');
    await talk('主人公|「え――」');
    $('veil').style.opacity = 1;
    bg('');
    await talk(
      '後ろを振り返った瞬間、強い衝撃と共に、僕の視界は真っ黒に染まった。',
      '？？？|「おい！　だい、大丈夫ですか！　誰か救急車を――！！」',
      '遠のく意識の中でそんな声を聞いたのを最後に、僕が人間の世界で目を覚ますことはなかった。',
    );
    hide('box');
    $('veil').style.opacity = 0;
    ach(0);
    unskip();
    const i = await panel(
      '<div class="sheet"><h2>死亡ログ</h2><dl><dt>種族</dt><dd>人間（オス）</dd><dt>生存期間</dt><dd>26年4ヶ月</dd><dt>獲得実績</dt><dd>成人、社畜</dd></dl><p>やり直しますか？</p></div><div class="r"><button class="go">はい</button><button>いいえ</button></div>',
    );
    if (i == 1) {
      const j = await panel(
        '<p class="pl">ホームに戻りますが、よろしいですか？</p><div class="r"><button>はい</button><button>いいえ</button></div>',
      );
      if (j == 0) return title();
    }
    return roulette();
  }
  const KIND = [
    ['馬（競走馬）', '競走馬として生まれる', 'horse'],
    ['猫（ペット）', 'ペット', 'cat'],
    ['ひな', '養鶏目的'],
    ['犬（ペット）', 'ペット'],
    ['ラット（実験用）', '実験用として'],
    ['多頭飼育', '避妊治療をしてなかった'],
  ];
  async function roulette() {
    se('rebirth');
    const draw = ([n, d, p]) =>
      `<div class="face">${p ? `<img src="${p == 'cat' ? 'a/cat.gif' : tint.bay}" alt="">` : '<span>？</span>'}</div><h2 class="pl">${n}</h2><p class="pl wh">${d}</p>`;
    show('pan', 'flex');
    $('pan').className = '';
    $('pan').style.background = '';
    let d = 0.09;
    for (let i = 0; i < 19; i++) {
      $('pan').innerHTML = draw(KIND[i % 6]);
      if (i > 10) d += 0.045;
      await wait(d);
    }
    $('pan').innerHTML = draw(KIND[0]);
    hush('rebirth');
    se('sp6');
    await wait(0.5);
    const by = [6, 7, 8, 9, 10, 11].filter((i) => !sv.z.includes(i)).slice(0, 2);
    await panel(
      draw(KIND[0]) +
        (by.length
          ? `<p class="pl wh">同じ日に、${by.map((i) => ZU[i][0].replace(/（.*/, '')).join('と、')}が生まれた。</p>`
          : '') +
        '<button class="go">次へ</button>',
    );
    zu(...by);
    hide('pan');
    return reborn(1);
  }
  async function reborn() {
    save('reborn');
    hide('pan');
    bg('blur');
    fgs();
    $('veil').style.opacity = 1;
    await veil(0, 1);
    await talk(
      'ここはどこだ……？\n確か僕は、車に轢かれたはず。',
      'そこからの記憶が一切ない。一体どうなってるんだ？',
    );
    se('neigh');
    await talk('うわっ！　なんだ今の音、馬の鳴き声！？');
    giant();
    await talk(
      '慌ててあたりを見渡すと、目の前に信じられないほど巨大な馬の顔があった。',
      'というか……なんか僕、めちゃくちゃ目線が低くないか？',
      '育成牧場のスタッフ|「いやー、無事に生まれてきてくれてよかったですね！」',
      '馬主|「いい血統から生まれた子だからね。将来が楽しみだ、期待しているよ」',
      'は？　どういう状況？\nもしかして僕……馬に生まれ変わったのか！？',
    );
    bgm('farm');
    await to('farm');
    fgs(['bay', 16, 56]);
    await talk(
      'それから少しずつ、僕は自分の置かれた状況を理解していった。',
      'どうやら前世で事故死した僕は、異世界ではなく「現実の競馬界」に転生してしまったらしい。',
      'しかも、ただの馬ではない。\n走るために生み出されたエリート ― サラブレッドとして。',
      '不思議なことに、人間の頃の記憶や言葉の知識ははっきりと残っている。\nそのため、人間のスタッフたちの会話もすべて理解できていた。',
      '主人公|（まあ、満員電車に揺られる社畜に戻るよりは、大自然を走ってる方がマシか！）',
      () => win('bay'),
      '僕はサラリーマン時代のストレスを爆発させるように、草原を無邪気に駆け回った。',
    );
    fgs(['red', 33, 58], ['bay', 16, 34, 1]);
    await talk(
      '母|「こらこら、転ばないように気をつけて走るのよ」',
      '僕を生んでくれた母馬は、かつて重賞を賑わせた元・名牝だった。',
      '優しい母に実の親のような温かさを感じつつも、僕は２年後に待ち受ける「競走馬としての運命」を知ることになる。',
      '母|「我が子よ、これだけは絶対に忘れてはだめ。生き残るために、しっかり聞いて」',
      '母|「あなたの視界の右上に、星マークのゲージが見えるでしょう？」',
    );
    G.fr = 70;
    gset();
    show('gauge');
    se('gauge');
    await talk(
      '母|「それは『人間との友好度』。人間に期待され、好かれればゲージは上がるけれど、嫌われれば下がっていくわ」',
      '母|「もしゲージが下がりすぎて赤くなり、そのまま数日が経つと……\n　最後には、この世にいられなくなるの」',
      '母|「それだけは、絶対に避けるのよ……」',
      '主人公|（ひえっ……！　馬の世界も、社畜並みにシビアかよ！\n　要するに人間に『使えない馬』って思われたら終わりってことか……！）',
      '生き残るためにも、人間に好かれ、結果を出さなきゃいけない。',
      '元サラリーマンの生存戦略が、ここから始まった。',
    );
    return debut();
  }
  async function debut() {
    save('debut');
    bgm('farm');
    hide('pan');
    gset();
    show('gauge');
    await to('train');
    fgs(['bay', 32, 62]);
    await talk(
      '〜一年後〜',
      '生まれてから１年が経ち、僕を乗せる鞍上（ジョッキー）や調教師が決まった。',
      '人を背中に乗せて走る訓練は想像以上に過酷だったが、元人間の知性でなんとか乗り越え、本格的なトレーニングセンターでの調教が始まった。',
    );
    await training();
    await talk(
      '〜さらに時は流れ、２歳・デビュー前夜〜',
      '僕は２歳になり、調教でもそれなりのタイムを出せるようになっていた。\n明日はついにデビュー戦（新馬戦）。',
      'ここで結果を残して大きな舞台へ進めば、引退後も「種牡馬」や「功労馬」として、贅沢で安心な余生が約束される。',
      '主人公|（元社畜の意地を見せてやる。明日は絶対に結果を残すんだ！）',
    );
    bgm('');
    await to('stand');
    se('fanfare');
    await talk(
      'いよいよ、レース本番。１着を目指して全力で走るのみだ。',
      '出走するのは全16頭。当然、みんなデビュー戦だが、他の馬たちの殺気だったオーラに圧倒されそうになる。',
      'ゲートが開く音が思ったより大きい。\nこの一瞬の判断が、デビュー戦の行方を決める。',
    );
    const k = await tac(
      ['迷わず先頭を奪いにいく', 'front'],
      ['周りのペースを見ながら様子を窺う', 'wait'],
      ['音に驚いて出脚が一瞬遅れる', 'late'],
      ['無心になって脚を使うことだけ考える', 'last'],
      ['周りの殺気に圧倒され萎縮する', 'fear'],
    );
    hush('fanfare');
    const L = k == 'late' || k == 'fear';
    if (L) G.late = 1;
    if (k == 'late')
      await talk(
        '主人公|（うおっ！？　ゲートが開く音デカすぎ――）',
        '周りの馬のロケットスタートにビビり、僕は完全にスタートで出遅れてしまった。',
      );
    const rk = await race(1, k);
    bgm('');
    await to('stand');
    fgs(['bay', 32, 62]);
    if (L) {
      await talk(
        '道中、必死に追いかけたものの、前を走る馬たちが巻き上げる砂（キックバック）が顔に当たってめちゃくちゃ痛かった。',
      );
      G.mt += G.gain;
      stat();
      se('param');
      await talk(`だが、怖さには慣れた。メンタルが ${G.gain} 上がった！`);
    }
    if (rk > 5) {
      await talk(
        `結局、前を走る集団に追いつくことができないまま、僕のデビュー戦は${rk}着という${rk > 9 ? '惨敗' : '結果'}に終わった。`,
        L
          ? 'ジョッキー|「すみません、スタートで驚いて出遅れちゃいましたね……。能力はあると思うんですが、結果を出せず申し訳ないです」'
          : 'ジョッキー|「すみません……。能力はあると思うんですが、結果を出せず申し訳ないです」',
        '調教師|「いや、初めてのレースだし、まずは無事に回ってきてくれただけで十分だよ。これから一緒に頑張ろう」',
      );
      await gau(G.fr - 5);
      await talk(
        '主人公|（うわあああ！　怒られはしなかったけどゲージ下がってるーーー！！）',
        '優しい言葉とは裏腹に、シビアに削られる友好度。',
        '１ヶ月後には「未勝利戦」が控えている。次こそ本当に結果を残さなければ、次がない。',
      );
      return maiden1();
    }
    if (rk == 1) {
      await talk(
        '無我夢中で駆け抜けると、前には誰もいなかった。１着だ。',
        'ジョッキー|「デビュー戦で勝っちゃいましたよ！　すごい馬だ！」',
        '調教師|「いやー素晴らしい！　まずは待望の１勝だね。ありがとう！」',
      );
      await gau(G.fr + 20);
      ach(1);
      G.wins++;
      return class1();
    }
    await talk(
      `結果は${rk}着。デビュー戦としては、悪くない走りだった。`,
      '調教師|「初めてのレースで掲示板か。これから一緒に頑張ろう」',
    );
    await gau(G.fr + 5);
    await talk(
      '主人公|（ふぅ……。でも、勝たないと次の保証はないんだよな）',
      '１ヶ月後には「未勝利戦」が控えている。次こそ、絶対に結果を残そう。',
    );
    return maiden1();
  }
  async function maiden1() {
    save('maiden1');
    await training();
    bgm('');
    await to('stand');
    await talk(
      '〜一ヶ月後・未勝利戦〜',
      G.late ? '前回の反省を生かし、ゲート練習を重ねた。' : '前回のレースを思い返しながら、練習を重ねた。',
      'ここで負けたら本当に「お肉」にされてしまうかもしれない。死活問題だ。',
    );
    se('fanfare');
    await talk('今度は抜群のスタートを切りたい。どう走ろうか。');
    const k = await tac(
      ['馬群の中で、内側が空くのを待つ', 'wait'],
      ['外側を、力でまくっていく', 'outer'],
      ['最後の直線にすべてをかける', 'last'],
    );
    hush('fanfare');
    const rk = await race(2, k);
    bgm('');
    await to('stand');
    fgs(['bay', 32, 62]);
    await talk(
      '最後の直線、ジョッキーの激しい風車ムチが僕のプロテクターに響いた。',
      '主人公|（ハァ、ハァ……！　脚がちぎれそうだけど、社畜の残業に比べたらこれくらい……！！）',
      '無我夢中でゴール板を駆け抜けた。',
    );
    if (rk == 1) return firstwin();
    if (rk <= 5) {
      await talk(
        'ジョッキー|「いやー！　最後に鋭く伸びてくれたんですが、惜しくも差し切れませんでしたね！」',
        `調教師|「よく頑張ったよ！　${rk}着なら次につながる、いい内容だ！」`,
        `ハァ、ハァ……集中しすぎて周りが見えなかったが、${rk}着か。`,
        '勝てはしなかったものの、掲示板（５着以内）に入ったことで、ひとまずは最悪の危機を免れたようだ。',
      );
      await gau(G.fr + 10);
      await talk('主人公|（ふぅ……命を繋ぎ止めたぞ。でも、次は絶対に勝つ！）');
    } else {
      await talk(`結果は${rk}着。掲示板（５着以内）にも届かなかった。`, '調教師|「……うん。まあ、次だな」');
      await gau(G.fr - 25);
      await talk('主人公|（声がぜんぜん笑ってない……！）');
    }
    return maiden2();
  }
  async function maiden2() {
    if (G.fr <= 20) return doom();
    save('maiden2');
    await talk('その後、僕はさらにトレーニングを重ね、次の未勝利戦へと挑んだ。');
    await training();
    bgm('');
    await to('stand');
    await talk(
      '〜さらに次のレース〜',
      G.fr >= 70
        ? '前走の走りが評価され、今回は僕が「１番人気」の上位評価だった。'
        : 'もう後がない。ここで勝たなければ、本当に終わってしまう。',
    );
    const k = await tac(
      ['先頭から３番手の絶好位をキープする', 'good'],
      ['スタートから先頭に立って逃げきる', 'front'],
      ['後ろで脚をためる', 'last'],
    );
    if (k == 'good') ach(5);
    const rk = await race(3, k);
    bgm('');
    await to('stand');
    fgs(['bay', 32, 62]);
    if (rk == 1) {
      await talk('最後の直線 ― 前を走る馬たちを、圧倒的なスピードで一瞬で置き去りにした。');
      return firstwin();
    }
    await talk(
      `結果は${rk}着。勝ちきれなかった。`,
      'ジョッキー|「すみません、あと少しだったんですが……」',
      '調教師|「……オーナーには、私から話しておくよ」',
    );
    await gau(G.fr - 25);
    return maiden2();
  }
  async function firstwin() {
    G.wins++;
    ach(1);
    se('sp5');
    await talk(
      '主人公|（見たか！　これが元サラリーマンの底力だーーー！！）',
      '１着でゴールイン！',
      'ジョッキー|「ついにやりましたね！　最高の競馬をしてくれました！」',
      '調教師|「いやー素晴らしい！　まずは待望の１勝だね。ありがとう！」',
    );
    await gau(G.fr + 15);
    await talk(
      'ついに掴んだ初勝利。これで僕は「１勝クラス」への昇格を決め、競走馬として生き残る権利を確固たるものにしたのだった。',
    );
    return class1();
  }
  async function class1() {
    if (G.fr <= 20) return doom();
    save('class1');
    await training();
    bgm('');
    await to('stand');
    await talk(
      '〜一勝クラス　出走当日〜',
      'ここまで調教も頑張ってきた。メンタルを安定させるための訓練も厳しいものだったが、成長することができた。',
    );
    se('fanfare');
    const k = await tac(['人間時代の知識で、展開を読む', 'read'], ['何も考えず、全力で走る', 'outer']);
    hush('fanfare');
    const rk = await race(4, k);
    bgm('');
    await to('stand');
    fgs(['bay', 32, 62]);
    if (rk == 1) {
      G.wins++;
      await talk('僕は１着でゴールすることができ、重賞レースへの出走も見えてきた。');
      return glory();
    }
    await talk(`結果は${rk}着。上のクラスの壁は厚かった。`, '調教師|「このクラスだと、まだ厳しいか……」');
    await gau(G.fr - 30);
    return class1();
  }
  async function glory() {
    save('glory');
    bgm('');
    await to('stand');
    await talk(
      '〜それからの僕〜',
      '人間時代の戦略的思考と、厳しいメンタルトレーニングを乗り越え、僕の才能は開花した。',
    );
    se('param');
    await talk('【精神力・体力が大幅に上昇！】');
    G.hp += 20;
    G.mt += 10;
    stat();
    await talk(
      'その後、１勝クラスを勝ち上がった僕は、ついに日本最高峰の舞台「G1レース」へと駒を進める。',
      '馬主|「ここを勝てば種牡馬だ。一生、安泰だぞ」',
      '主人公|（……負けたら、どうなるんだろう）',
    );
    await training();
    bgm('');
    await to('stand');
    se('fanfare');
    await talk(
      '〜G1レース　当日〜',
      '並み居る強豪たち。ここにいるのは、勝ち続けてきた馬だけだ。\n人間の記憶も、調教も、全部ここで使う。',
    );
    const k = await tac(
      ['絶好位で、勝負どころを待つ', 'good'],
      ['先頭に立って、誰にも譲らない', 'front'],
      ['最後の直線に、すべてをかける', 'last'],
    );
    hush('fanfare');
    const rk = await race(5, k);
    bgm('');
    await to('stand');
    fgs(['bay', 32, 62]);
    if (rk > 1) {
      await talk(
        `結果は${rk}着。`,
        'ジョッキー|「すみません……でも、本当に、よく走ってくれました」',
        '引き上げる途中、前脚に鈍い痛みが走った。',
        '調教師|「……脚を、やってますね」',
        '馬主|「G1を勝ってないんじゃ、種牡馬の話も来ないな」',
      );
      await gau(15);
      await talk('主人公|（待ってくれ。この前まで、最高の馬だって言ってたじゃないか）');
      G.star = 1;
      return doom();
    }
    se('sp5');
    await talk('並み居る強豪たちを蹴散らし、ついに頂点へと上り詰めたのだ。');
    ach(2);
    ach(3);
    await to('farm');
    fgs(['bay', 33, 60]);
    await talk(
      '― 引退後。',
      '怪我をすることもなく、無事に輝かしい現役生活を引退した僕は、その実績を認められて超一流の「種牡馬（しゅぼば）」となった。',
      '毎日おいしいカイバを食べ、たくさんの牝馬に囲まれるという、前世の社畜時代からは考えられない大富豪のような余生を過ごし……。',
      '僕は23歳という、馬としては大往生の寿命を迎え、静かに目を閉じた。',
    );
    return result(
      0,
      'heaven',
      '23年4ヶ月',
      '現世での全プロセスを終了しました。',
    );
  }
  async function doom(re) {
    save('doom');
    zu(G.star ? 1 : 0);
    hide('pan');
    if (re !== 1) {
      bgm('doom');
      G.fr = Math.min(G.fr, 20);
      gset();
      show('gauge');
      hide('stat');
      await to('train', 1);
      fgs(['bay', 32, 62]);
      se('gauge');
      await talk(
        'ゲージが、赤くなった。',
        '夜。馬房の外から、人間たちの声が聞こえてくる。',
        G.star
          ? '？？？|「あれだけ稼いでくれたのに、残念ですね」'
          : '？？？|「今回の個体は……結果が出ませんでしたね」',
        '？？？|「……処分か」',
        '？？？|「仕方ない。維持費もかかるからな」',
        '主人公|（処分……？　待ってくれ。それって、僕のことか！？）',
        '処分決定――\n【死へのカウントダウン】が始まった。',
        '主人公|（逃げるしかない。前世の知識を、全部使ってでも……！）',
      );
    }
    await veil(1);
    hide('gauge');
    hide('box');
    unskip();
    const r = await RUN.play();
    fgs();
    bg('');
    $('veil').style.opacity = 0;
    if (r.ok) {
      ach(8);
      if (!r.deaths) ach(24);
      if (r.used <= 90) ach(25);
    }
    if (!r.ok) {
      ach(9);
      $('veil').style.opacity = 1;
      se('harpdown');
      await talk('カウントダウンが、０になった。', '？？？|「……ごめんな」');
      hide('box');
      $('veil').style.opacity = 0;
    }
    const age = `${2 + G.wins}年2ヶ月`,
      rec = `（脱出 ${r.used}秒　やり直し ${r.deaths}回）`;
    if (!r.ok) return result(1, '', age, '現世での全プロセスを終了しました。', 1);
    if (r.end == 'half') {
      ach(10);
      return result(3, 'shop', '継続中', `店の裏で、元気に暮らしている。${rec}`, 1);
    }
    if (r.end == 'true') {
      ach(11);
      return result(4, 'farm', '26年5ヶ月', `人間だったころより、一ヶ月だけ長く生きた。${rec}`, 1);
    }
    return result(2, '', age, `書類の「判定：不要」は、変わっていなかった。${rec}`, 1);
  }
  /* 結果の画面。n は ENDS の番号、again は「脱出だけ、もう一度」を出すか */
  async function result(n, b, d, m, again) {
    bgm('');
    unskip();
    hide('box');
    hide('gauge');
    hide('stat');
    fgs();
    seen(n);
    sv.s = null; // 終わったら、セーブを消す
    store();
    if (b) se('heavenly');
    const [h, c] = ENDS[n],
      L = G.got.map((i) => ACH[i][0]);
    const i = await panel(
      `<div class="sheet"><h2 class="${h[0] == 'B' ? 'bad' : ''}">${h}</h2><dl><dt>種族</dt><dd>馬（競走馬・オス）</dd><dt>生存期間</dt><dd>${d}</dd><dt>結末</dt><dd>${c}</dd><dt>獲得実績</dt><dd class="ac">${L.join('、') || '特になし'}</dd></dl><p>${m}</p><p>見た結末　${sv.e.length} / ${ENDS.length}</p></div><div class="r"><button class="go">タイトルへ</button><button>転生から、もう一度</button>${again ? '<button>脱出だけ、もう一度</button>' : ''}</div>`,
      b,
      'end',
    );
    hush();
    if (i == 2) return doom(1);
    fresh();
    return i == 0 ? title() : roulette();
  }
  /* ---------- 繰り返し ---------- */
  function step(dt) {
    const q = tasks;
    tasks = [];
    for (const t of q) {
      t.t -= dt;
      t.t <= 0 ? t.f() : tasks.push(t);
    }
    const k = ticks;
    ticks = [];
    for (const f of k) if (!f(dt)) ticks.push(f);
    if (scene) {
      const s = scene;
      s.up(dt);
      if (scene == s) s.draw();
    } else press = 0;
  }
  let lt = 0;
  const loop = (n) => {
    const dt = Math.min(0.05, (n - lt) / 1000 || 0.016);
    lt = n;
    for (let i = 0; i < speed; i++) step(dt);
    requestAnimationFrame(loop);
  };
  RUN.load();
  window.SEL = {
    RUN,
    get scene() {
      return scene;
    },
    get click() {
      return click;
    },
    set speed(v) {
      speed = v;
    },
    set hold(v) {
      hold = v;
    },
    set steer(v) {
      steer = v;
    },
    press() {
      press++;
    },
    G,
    step,
    used,
    start: { prologue, roulette, reborn, debut, doom, race, training },
    ach: () => sv.a,
  };
  Promise.all([prep(), document.fonts ? document.fonts.load('16px DG', 'あ').catch(() => {}) : 0]).then(
    () => {
      title();
      requestAnimationFrame(loop);
    },
  );
}
