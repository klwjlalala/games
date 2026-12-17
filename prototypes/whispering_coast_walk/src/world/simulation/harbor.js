// Chapter one is driven by local actions. No model response can advance a step.
import { formatWorldTime } from './world-clock.js';
import { applyRelationshipEvent, createRelationshipState } from './resident-relationships.js';

const paths = {
  light: {
    resident: 'barton', name: '巴顿', token: '琥珀灯芯', signal: '一长两短',
    task: '找巴顿试亮航灯', lead: '日志纸背的针孔透着光。老船长应该还记得那组灯号。',
    question: '借灯塔向雾里发信号',
    answer: '我把遮光板交给你。一长，两短……等等，雾里那盏小灯也跟着亮了。\n你看，回信的最后一笔，正是你斗篷上的星纹。把这截灯芯收好，下回认路靠它。'
  },
  tide: {
    resident: 'finn', name: '芬恩', token: '白螺哨', signal: '两短一长',
    task: '找芬恩辨认潮音', lead: '日志的水渍里夹着一片白螺壳。芬恩常在海雾里收笼。',
    question: '借螺哨听一听雾里的回声',
    answer: '听，两短一长。你才吹了第二声，远处就有人先把最后一声接上了。\n这支哨子的绳结，和你斗篷上的星结一模一样。拿着它吧，海上有人认得你。'
  }
};

export function restoreHarbor(data, clock) {
  const route = Object.hasOwn(paths, data?.route) ? data.route : '';
  const stage = data?.stage === 'log' ? 'log'
    : route && ['reply', 'done'].includes(data?.stage) ? data.stage : 'start';
  return {
    stage, route: stage === 'reply' || stage === 'done' ? route : '',
    usedDay: Number.isInteger(data?.usedDay) && data.usedDay > 0 && data.usedDay <= clock.dayIndex ? data.usedDay : 0,
    events: Array.isArray(data?.events) ? data.events.filter(x => typeof x === 'string').slice(-12).map(x => x.slice(0,120)) : []
  };
}

export function harborEvent(world, text) {
  const clock = world.worldClock;
  const events = world.harbor.events;
  events.push('第' + clock.dayIndex + '天 ' + formatWorldTime(clock) + '｜' + text);
  if (events.length > 12) events.shift();
}

export function chapter(world) {
  const { stage, route } = world.harbor;
  if (stage === 'start') {
    if (!Object.keys(world.commissions.completed).length) {
      return { step: 1, title: '第一张回执', hint: '完成任意一单，拿到盖着星纹的回执。海岸的风铃草就在小路旁。', action: '查看委托' };
    }
    return { step: 2, title: '回执上的星纹', hint: '回执上的图案和你斗篷的扣子一样。问问杂货商霍恩，他认得港里每一枚旧印章。', resident: 'horn',
      action: '去找霍恩', question: '给霍恩看星纹回执',
      answer: '这枚旧章是灯塔借给我们的。你翻过来，背面还有三个极细的小孔。\n雾来的前一晚，守灯人在旧港的航海日志上也扎过这样的孔。去灯塔脚下看看。' };
  }
  if (stage === 'log') return { step: 3, title: '被海水洇湿的一页', hint: '去旧港灯塔脚下，翻开航海日志。光能穿过纸上的针孔，海水却留下了另一条线索。', action: '前往航海日志' };
  const path = paths[route];
  if (stage === 'reply') return { step: 4, title: path.task, hint: path.lead, resident: path.resident,
    action: '去找' + path.name, question: path.question, answer: path.answer };
  return { step: 5, title: '雾里有回音', hint: '你和' + path.name + '一起收到了来自雾墙另一侧的回应。有人在等你回去。', token: path.token };
}

export function chooseSignal(world, route) {
  if (world.harbor.stage !== 'log' || !Object.hasOwn(paths, route)) return false;
  world.harbor.stage = 'reply';
  world.harbor.route = route;
  harborEvent(world, '翻开航海日志，决定' + paths[route].task + '。');
  return true;
}

export function speakForChapter(world, resident) {
  const scene = chapter(world);
  if (scene.resident !== resident.id) return null;
  const ending = scene.step === 4;
  world.harbor.stage = ending ? 'done' : 'log';
  const bond = resident.relationships.player ??= createRelationshipState();
  applyRelationshipEvent(bond, ending ? 'cooperation' : 'conversation');
  const note = ending ? '与' + resident.shortName + '收到回信，获得' + chapter(world).token + '。' : '霍恩认出了星纹，指向旧港的航海日志。';
  harborEvent(world, note);
  return { answer: scene.answer, note, ending };
}

export function useKeepsake(world) {
  const { harbor, worldClock, char } = world;
  if (harbor.stage !== 'done' || harbor.usedDay === worldClock.dayIndex ||
      (char.hp >= char.maxHp && char.stamina >= 100)) return false;
  char.hp = Math.min(char.maxHp, char.hp + 30);
  char.hpTrail = Math.max(char.hpTrail, char.hp);
  char.stamina = Math.min(100, char.stamina + 50);
  harbor.usedDay = worldClock.dayIndex;
  harborEvent(world, '轻握' + paths[harbor.route].token + '，耳畔又响起那阵潮声。');
  return true;
}

// Use saved facts rather than relying on the last few conversational turns.
export function harborRumor(world, residentId) {
  const path = paths[world.harbor.route];
  if (world.harbor.stage === 'done') {
    if (residentId === path.resident) return '还记得那天的信号吗？' + path.signal + '。我听到你说，雾那头有人等你。';
    if (residentId === 'horn') return '听' + path.name + '说，雾里真的有回信。那枚旧印章到底没认错人。';
  }
  const deliveries = world.commissions.completed;
  const news = {
    mara: ['windmill_mill', '奥林提过你送来的小麦。等磨成面粉，我想给大家做一锅热汤面。'],
    horn: ['herb_greenhouse', '莉娜托我谢谢你送来的风铃草。她还惦记着下一批空药瓶呢。'],
    finn: ['seabreeze_inn', '玛拉说你给旅馆送了鱼。下次退潮，我带你看看码头西边的渔笼。'],
    nia: ['horn_shop', '霍恩说你把羊毛送到摊上了。山坡上那一篮，刚好够纺一条围巾。']
  }[residentId];
  return news && deliveries[news[0]] ? news[1] : '';
}
