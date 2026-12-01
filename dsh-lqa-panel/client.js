/**
 * LQA 通读面板（Client 半）。
 *
 * 在 composer dock 放一个「LQA 通读」入口：点开 → 粘贴整段文案 → 选检查层 → 发送。
 * 发送走 `ctx.sessions.scope(sessionId).get('conversation').send(text)`，
 * 也就是把提示词当作一条用户消息送进当前会话，由 Agent 通读后出清单。
 * 不联网、不读屏、不碰游戏进程；文本只发往当前会话。
 */
window.__ModuleLoader__.load({
  id: 'dsh-lqa-panel',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useRef, useEffect } = React

    /** 五层定义：与 lqa-kit/五层检查表.md 保持一致。 */
    const LAYERS = {
      1: '逻辑一致性：后文是否推翻前文，时间、地点、人物、动机是否对得上，有没有自相矛盾',
      2: '专名与称谓：人名、地名、组织、称号前后是否一致，与角色设定和中文原文是否对得上',
      3: '信息增减：英文是否加了中文没有的信息（设定、态度、动作），或丢了中文有的信息',
      4: '人物口吻：这句话像不像这个身份、阶级、年龄的人说的；有没有把客气变抬杠、把委婉变直白',
      5: '语域：维多利亚时期英式英语；禁现代美式、禁网络用语、禁时代错置',
      6: '重写型本地化：英文是重写稿不是直译；查它作为独立成稿是否成立——设定一致、线索完整、不越权新增设定、口吻成立、语域统一',
    }

    const MODES = [
      { id: 'auto', label: '全查（推荐）', layers: [1, 2, 3, 4, 5, 6] },
      { id: 'adapt', label: '改写型专项', layers: [6] },
      { id: 'full', label: '直译型五层', layers: [1, 2, 3, 4, 5] },
      { id: 'logic', label: '逻辑矛盾', layers: [1] },
      { id: 'names', label: '专名称谓', layers: [2] },
      { id: 'info', label: '信息增减', layers: [3] },
      { id: 'tone', label: '人物口吻', layers: [4] },
      { id: 'register', label: '英式语域', layers: [5] },
    ]

    /**
     * 把用户粘贴的文本整理成一条完整的分析请求。
     * 纯函数，便于单独验证。
     * @param {{text?: string, layers?: number[], fix?: boolean}} o - 输入。
     * @returns {string} 可直接作为用户消息发送的提示词；文本为空时返回空串。
     */
    function buildPrompt(o) {
      const text = String((o && o.text) || '').replace(/\r\n/g, '\n').trim()
      if (text === '') return ''
      const picked = o && Array.isArray(o.layers) && o.layers.length > 0 ? o.layers : [1, 2, 3, 4, 5, 6]
      const hasRewrite = picked.indexOf(6) !== -1
      const hasFive = picked.some((n) => n >= 1 && n <= 5)
      const out = []
      if (hasRewrite && hasFive) {
        out.push('【LQA 通读】请把下面这段当作一整段来读。先判断它属于哪种：直译型（基本逐句对应中文）还是改写型（为了英文节奏、笑点、口吻重写过）。一句话给出判断依据，然后按对应标准查。')
        out.push('')
        out.push('无论哪种都要查：')
        out.push('- 逻辑一致性：后文是否推翻前文，时间、地点、人物、动机是否对得上')
        out.push('- 专名与称谓：人名、地名、组织、称号是否前后一致，与角色设定对不对得上')
        out.push('- 人物口吻：像不像这个身份、阶级、年龄的人说的')
        out.push('- 语域：维多利亚英式；禁现代美式、网络语、时代错置')
        out.push('')
        out.push('如果判定是直译型，额外查：')
        out.push('- 信息增减：逐条对照中文，英文加了什么、丢了什么')
        out.push('')
        out.push('如果判定是改写型，额外查：')
        out.push('- 设定一致性：改写有没有改出与前文矛盾的事实')
        out.push('- 线索完整性：玩家从英文能不能推出和中文版一样的结论；线索被改没、改弱、挪走或提前说破')
        out.push('- 越权新增：有没有凭空发明世界观、新设定、新人物关系')
        out.push('- 跨语言事实：和中文/其它语言版本不同，是有意改写还是事实变了')
        out.push('')
        out.push('输出格式：')
        out.push('1) 先给 3–5 行总评：类型判断 + 能不能上线 + 最危险的 1–2 处；改写型还要说哪几处改写比直译好。')
        out.push('2) 再给一张 Markdown 表格：行号 | 原文 | 检查项 | 严重度 | 问题 | 建议改法')
        out.push('   严重度用 Critical / Major / Minor；行号沿用我给的编号，没有就按自然段从 1 数。')
        out.push('3) 最后单独列「Critical 清单」，没有就写「无」。')
        out.push('')
        out.push('规则：')
        out.push('- 判定为改写型就不要逐句对照、不要要求直译；改写得好与改写错了要分开说。')
        out.push('- 侦探题材：线索被弄丢或提前说破，一律 Critical。')
        out.push('- 不确定的标「待核」，不要编。')
        out.push('- 我给了中文时：直译型以中文为对照；改写型中文只作设定参考。')
        if (o && o.fix === false) out.push('- 只指出问题，不用给改法。')
        out.push('')
        out.push('文本：')
        out.push(text)
        return out.join('\n')
      }
      if (hasRewrite) {
        out.push('【LQA 重写型本地化通读】这一版英文是重写稿，不是直译。不要逐句对照，不要要求直译。')
        out.push('判断标准换成：它作为一份独立的英文成稿，是否还成立。')
        out.push('')
        out.push('检查项：')
        out.push('A 设定一致性：与已知设定、前文是否矛盾（时间、地点、人物关系、组织、事件顺序）')
        out.push('B 线索完整性：玩家从英文里还能不能推出和中文版一样的结论；线索有没有被改没、改弱、挪到别处，或者被提前说破')
        out.push('C 信息增减：新增的信息是否越权（凭空发明世界观、新设定、新人物关系）；丢掉的信息是否影响理解或后续剧情')
        out.push('D 人物口吻：改写后这个人还像不像这个人（身份、阶级、年龄、和对方的关系）')
        out.push('E 语域与时代：维多利亚英式；禁现代美式、网络语、时代错置')
        out.push('F 跨语言一致：和中文版或其它语言版本不同，是有意改写，还是事实变了')
        out.push('')
        out.push('输出格式：')
        out.push('1) 先给 3–5 行总评：能不能上线；最危险的一处；以及哪几处改写其实比直译好，明确说出来。')
        out.push('2) 再给一张 Markdown 表格：行号 | 类型（改写/新增/丢失/矛盾/口吻/语域）| 严重度 | 说明 | 建议')
        out.push('   严重度用 Critical / Major / Minor；行号沿用我给的编号，没有就按自然段从 1 数。')
        out.push('3) 最后单独列「Critical 清单」，没有就写「无」。')
        out.push('')
        out.push('规则：')
        out.push('- 中文版只作设定参考，不作为逐句对照的标准；允许改写，但改写不能改事实、不能改掉线索。')
        out.push('- 侦探题材：线索被改写弄丢或提前说破，一律 Critical。')
        out.push('- 区分「改写得好」和「改写错了」，不要一律判错。')
        out.push('- 不确定的标「待核」，不要编。')
        if (o && o.fix === false) out.push('- 只指出问题，不用给改写建议。')
        out.push('')
        out.push('文本：')
        out.push(text)
        return out.join('\n')
      }
      out.push('【LQA 直译型五层】请把下面这段当作一整段来读，先看上下文，不要逐词查。')
      out.push('')
      out.push('检查层：')
      for (const n of picked) out.push('- ' + LAYERS[n])
      out.push('')
      out.push('输出格式：')
      out.push('1) 先给 3–5 行总评：这段能不能上线、最危险的 1–2 处是什么。')
      out.push('2) 再给一张 Markdown 表格：行号 | 原文 | 层 | 严重度 | 问题 | 建议改法')
      out.push('   严重度用 Critical / Major / Minor；行号沿用我给的编号，没有编号就按自然段从 1 数。')
      out.push('3) 最后单独列「Critical 清单」，没有就写「无」。')
      out.push('')
      out.push('规则：')
      out.push('- 不确定的标「待核」，不要编。')
      out.push('- 我给了中文就以中文为准判断英文；没给就只判断英文内部一致性。')
      if (o && o.fix === false) out.push('- 只指出问题，不用给改法。')
      out.push('- 不要重写整段，只改有问题的行。')
      out.push('')
      out.push('文本：')
      out.push(text)
      return out.join('\n')
    }

    const COLOR = {
      text: 'var(--dsw-alias-text-primary, #e8e8ea)',
      muted: 'var(--dsw-alias-text-secondary, #9a9aa2)',
      border: 'var(--dsw-alias-border-secondary, #36363d)',
      bg: 'var(--dsw-alias-bg-elevated, #1d1d22)',
      brand: 'var(--dsw-alias-brand-primary, #4d6bfe)',
      danger: 'var(--dsw-alias-text-danger, #e26a6a)',
    }

    const btn = (primary) => ({
      appearance: 'none',
      border: '1px solid ' + (primary ? COLOR.brand : COLOR.border),
      background: primary ? COLOR.brand : 'transparent',
      color: primary ? '#fff' : COLOR.text,
      borderRadius: 7,
      padding: '5px 12px',
      font: 'inherit',
      fontSize: 13,
      cursor: 'pointer',
      lineHeight: 1.6,
    })

    const chip = (active) => ({
      appearance: 'none',
      border: '1px solid ' + (active ? COLOR.brand : COLOR.border),
      background: active ? 'color-mix(in srgb, ' + COLOR.brand + ' 18%, transparent)' : 'transparent',
      color: active ? COLOR.text : COLOR.muted,
      borderRadius: 999,
      padding: '3px 10px',
      font: 'inherit',
      fontSize: 12,
      cursor: 'pointer',
    })

    /** 折叠态入口 + 展开态面板。 */
    function LqaPanel(props) {
      const [open, setOpen] = useState(false)
      const [text, setText] = useState('')
      const [mode, setMode] = useState('auto')
      const [fix, setFix] = useState(true)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const areaRef = useRef(null)

      useEffect(() => {
        if (!open) return undefined
        const timer = setTimeout(() => {
          if (areaRef.current) areaRef.current.focus()
        }, 0)
        const onKey = (event) => {
          if (event.key === 'Escape') setOpen(false)
        }
        document.addEventListener('keydown', onKey)
        return () => {
          clearTimeout(timer)
          document.removeEventListener('keydown', onKey)
        }
      }, [open])

      const layers = (MODES.find(m => m.id === mode) || MODES[0]).layers
      const prompt = buildPrompt({ text, layers, fix })

      const send = () => {
        if (busy) return
        if (prompt === '') {
          setError('先把要查的文本粘进来。')
          return
        }
        setError('')
        setBusy(true)
        Promise.resolve()
          .then(() => props.sendPrompt(prompt))
          .then(() => {
            setText('')
            setOpen(false)
            setNotice('已发送，看对话里的分析。')
          })
          .catch((err) => {
            setError('发送失败：' + String((err && err.message) || err))
          })
          .finally(() => setBusy(false))
      }

      const copy = () => {
        if (prompt === '') {
          setError('先把要查的文本粘进来。')
          return
        }
        setError('')
        const done = () => setNotice('提示词已复制，可自己粘到输入框。')
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(prompt).then(done, () => setError('复制失败，请手动全选复制。'))
        } else {
          setError('这个环境不支持剪贴板，请手动全选复制。')
        }
      }

      if (!open) {
        return h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, padding: '2px 0' } },
          h('button', {
            type: 'button',
            onClick: () => { setOpen(true); setNotice('') },
            title: '打开 LQA 通读面板',
            'aria-expanded': false,
            style: Object.assign(btn(false), { display: 'inline-flex', alignItems: 'center', gap: 6 }),
          }, h('span', { 'aria-hidden': true }, '⌕'), 'LQA 通读'),
          notice !== '' && h('span', { style: { color: COLOR.muted, fontSize: 12 } }, notice))
      }

      return h('div', {
        role: 'group',
        'aria-label': 'LQA 通读面板',
        style: {
          border: '1px solid ' + COLOR.border,
          background: COLOR.bg,
          borderRadius: 10,
          padding: 10,
          margin: '4px 0',
          boxShadow: '0 6px 24px rgba(0,0,0,0.25)',
        },
      },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 } },
          h('strong', { style: { fontSize: 13, color: COLOR.text } }, 'LQA 通读'),
          h('span', { style: { fontSize: 12, color: COLOR.muted, flex: 1 } }, '整段粘贴，由当前会话通读'),
          h('button', {
            type: 'button',
            onClick: () => setOpen(false),
            'aria-label': '收起面板',
            style: Object.assign(btn(false), { padding: '2px 8px' }),
          }, '×')),

        h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 } },
          MODES.map(m => h('button', {
            key: m.id,
            type: 'button',
            onClick: () => setMode(m.id),
            'aria-pressed': mode === m.id,
            style: chip(mode === m.id),
          }, m.label))),

        h('textarea', {
          ref: areaRef,
          value: text,
          onChange: (event) => { setText(event.target.value); setNotice('') },
          onKeyDown: (event) => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
              event.preventDefault()
              send()
            }
          },
          placeholder: '粘贴整段英文（或中英对照）。按顺序、一行一句，带角色名更好。\n公司未上线文本请先确认能否外发。',
          spellCheck: false,
          style: {
            width: '100%',
            boxSizing: 'border-box',
            minHeight: 132,
            maxHeight: 280,
            resize: 'vertical',
            background: 'transparent',
            color: COLOR.text,
            border: '1px solid ' + COLOR.border,
            borderRadius: 8,
            padding: 8,
            font: 'inherit',
            fontSize: 13,
            lineHeight: 1.6,
          },
        }),

        h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' } },
          h('button', { type: 'button', onClick: send, disabled: busy, style: Object.assign(btn(true), busy ? { opacity: 0.6, cursor: 'default' } : {}) },
            busy ? '发送中…' : '发送分析'),
          h('button', { type: 'button', onClick: copy, style: btn(false) }, '复制提示词'),
          h('label', { style: { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: COLOR.muted } },
            h('input', { type: 'checkbox', checked: fix, onChange: (event) => setFix(event.target.checked) }),
            '给改法'),
          h('span', { style: { flex: 1 } }),
          h('span', { style: { fontSize: 12, color: COLOR.muted } }, 'Ctrl+Enter 发送')),

        error !== '' && h('div', { role: 'alert', style: { marginTop: 6, fontSize: 12, color: COLOR.danger } }, error))
    }

    return {
      inject: ['slots', 'sessions'],
      apply(ctx) {
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'lqa-panel',
          order: 40,
          inject: (sessionId) => ({
            sendPrompt: (message) => {
              const scope = ctx.sessions.scope(sessionId)
              const conversation = scope === undefined ? undefined : scope.get('conversation')
              if (conversation === undefined || conversation === null) {
                throw new Error('当前会话还没有可用的输入通道，先发一条消息再试')
              }
              return conversation.send(message)
            },
          }),
        }, LqaPanel))
      },
      /** 暴露给本地语法/单元测试，不参与运行时。 */
      test: { buildPrompt, MODES, LAYERS },
    }
  },
})
