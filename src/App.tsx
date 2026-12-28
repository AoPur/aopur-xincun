import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Bell,
  ChevronRight,
  CircleUserRound,
  Code2,
  LayoutDashboard,
  Search,
  ShieldCheck,
  Trophy,
} from 'lucide-react'
import './App.css'

type Page = 'home' | 'problems' | 'problem' | 'submissions' | 'ranking'

type Problem = {
  id: number
  title: string
  difficulty: '入门' | '普及-' | '普及' | '提高'
  tags: string[]
  accepted: number
  submissions: number
  timeLimit: string
  memoryLimit: string
  description: string
  input: string
  output: string
  sampleInput: string
  sampleOutput: string
}

type AuthUser = {
  id: string
  email?: string
}

type AuthSession = {
  access_token: string
  refresh_token: string
  expires_at?: number
  expires_in?: number
  user: AuthUser
}

type LeaderboardEntry = {
  user_id: string
  username: string
  has_red_square: boolean
  solved_count: number
}

const AUTH_SESSION_KEY = 'aopur-supabase-session'
const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL ?? '')
  .replace(/\/rest\/v1\/?$/, '')
  .replace(/\/+$/, '')
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''

async function authRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error('登录服务尚未配置，请稍后再试。')
  }

  const response = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })
  if (response.status === 204) return undefined as T
  const result = await response.json() as T & { msg?: string; message?: string; error_description?: string }

  if (!response.ok) {
    throw new Error(result.msg ?? result.message ?? result.error_description ?? '请求失败，请稍后重试。')
  }

  return result
}

function persistSession(session: AuthSession) {
  const expiresAt = session.expires_at ?? (session.expires_in ? Date.now() / 1000 + session.expires_in : undefined)
  localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({ ...session, expires_at: expiresAt }))
}

async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error('排行榜服务尚未配置。')
  }

  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/leaderboard?select=user_id,username,has_red_square,solved_count&order=solved_count.desc,username.asc&limit=100`,
    {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
    },
  )
  if (!response.ok) {
    throw new Error('排行榜数据暂不可用，请确认已在 Supabase 执行数据库迁移。')
  }
  return response.json() as Promise<LeaderboardEntry[]>
}

function subscribeToLeaderboard(onChange: () => void, onStatus: (connected: boolean) => void) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return () => {}

  const socketUrl = new URL(`${SUPABASE_URL.replace(/^http/, 'ws')}/realtime/v1/websocket`)
  socketUrl.searchParams.set('apikey', SUPABASE_KEY)
  socketUrl.searchParams.set('vsn', '1.0.0')
  let socket: WebSocket | undefined
  let reconnectTimer: number | undefined
  let heartbeatTimer: number | undefined
  let reconnectDelay = 1000
  let reference = 1
  let stopped = false

  const connect = () => {
    if (stopped) return
    socket = new WebSocket(socketUrl)
    socket.onopen = () => {
      reconnectDelay = 1000
      socket?.send(JSON.stringify({
        topic: 'realtime:public:leaderboard',
        event: 'phx_join',
        payload: {
          config: {
            broadcast: { ack: false, self: false },
            presence: { key: '' },
            postgres_changes: [
              { event: '*', schema: 'public', table: 'profiles' },
              { event: '*', schema: 'public', table: 'problem_solves' },
            ],
          },
          access_token: SUPABASE_KEY,
        },
        ref: String(reference),
        join_ref: String(reference),
      }))
      reference += 1
      heartbeatTimer = window.setInterval(() => {
        if (socket?.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({
            topic: 'phoenix',
            event: 'heartbeat',
            payload: {},
            ref: String(reference++),
          }))
        }
      }, 25000)
    }
    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(String(event.data)) as { event?: string; payload?: { status?: string; response?: { postgres_changes?: unknown[] } } }
        if (message.event === 'phx_reply' && message.payload?.status === 'ok') {
          onStatus(true)
          if ((message.payload.response?.postgres_changes?.length ?? 0) === 0) {
            onStatus(false)
          }
        } else if (message.event === 'postgres_changes') {
          onChange()
        }
      } catch {
        onStatus(false)
      }
    }
    socket.onerror = () => onStatus(false)
    socket.onclose = () => {
      onStatus(false)
      if (heartbeatTimer !== undefined) window.clearInterval(heartbeatTimer)
      if (!stopped) {
        reconnectTimer = window.setTimeout(connect, reconnectDelay)
        reconnectDelay = Math.min(reconnectDelay * 2, 30000)
      }
    }
  }

  connect()
  return () => {
    stopped = true
    if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer)
    if (heartbeatTimer !== undefined) window.clearInterval(heartbeatTimer)
    socket?.close()
  }
}

const problems: Problem[] = [
  {
    id: 1001,
    title: 'A + B Problem',
    difficulty: '入门',
    tags: ['基础语法', '模拟'],
    accepted: 2847,
    submissions: 3921,
    timeLimit: '1.00 s',
    memoryLimit: '128 MB',
    description: '给定两个整数 A 和 B，请你计算它们的和。',
    input: '一行，包含两个用空格分隔的整数 A 和 B。',
    output: '输出一行，包含 A 与 B 的和。',
    sampleInput: '1 2',
    sampleOutput: '3',
  },
  {
    id: 1002,
    title: '三角形判断',
    difficulty: '入门',
    tags: ['分支', '几何'],
    accepted: 1986,
    submissions: 2764,
    timeLimit: '1.00 s',
    memoryLimit: '128 MB',
    description: '给定三个边长，判断它们能否构成三角形。',
    input: '一行，包含三个正整数 a、b、c。',
    output: '能构成三角形输出 Yes，否则输出 No。',
    sampleInput: '3 4 5',
    sampleOutput: 'Yes',
  },
  {
    id: 1003,
    title: '最大公约数',
    difficulty: '普及-',
    tags: ['数学', '枚举'],
    accepted: 1432,
    submissions: 2088,
    timeLimit: '1.00 s',
    memoryLimit: '256 MB',
    description: '给定两个正整数，求它们的最大公约数。',
    input: '一行，包含两个正整数 a 和 b。',
    output: '输出最大公约数。',
    sampleInput: '12 18',
    sampleOutput: '6',
  },
  {
    id: 1004,
    title: '递归求阶乘',
    difficulty: '普及-',
    tags: ['递归', '函数'],
    accepted: 1108,
    submissions: 1723,
    timeLimit: '1.00 s',
    memoryLimit: '128 MB',
    description: '计算非负整数 n 的阶乘 n!。',
    input: '一行，一个非负整数 n。',
    output: '输出 n! 的值。',
    sampleInput: '5',
    sampleOutput: '120',
  },
  {
    id: 1005,
    title: '数字排序',
    difficulty: '普及',
    tags: ['排序', '数组'],
    accepted: 836,
    submissions: 1492,
    timeLimit: '1.00 s',
    memoryLimit: '256 MB',
    description: '给定 n 个整数，请将它们按从小到大排列后输出。',
    input: '第一行一个整数 n，第二行包含 n 个整数。',
    output: '按升序输出 n 个整数，相邻数字用空格隔开。',
    sampleInput: '5\n5 1 3 2 4',
    sampleOutput: '1 2 3 4 5',
  },
  {
    id: 1006,
    title: '最短路入门',
    difficulty: '提高',
    tags: ['图论', '最短路'],
    accepted: 412,
    submissions: 1058,
    timeLimit: '2.00 s',
    memoryLimit: '512 MB',
    description: '求一个带权有向图中，起点到终点的最短距离。',
    input: '第一行包含 n、m、s、t；接下来 m 行包含 u、v、w。',
    output: '输出起点到终点的最短距离。',
    sampleInput: '4 5 1 4\n1 2 2\n1 3 5\n2 3 1\n2 4 7\n3 4 2',
    sampleOutput: '5',
  },
]

function App() {
  const [page, setPage] = useState<Page>('home')
  const [selectedProblem, setSelectedProblem] = useState(problems[0])
  const [query, setQuery] = useState('')
  const [difficulty, setDifficulty] = useState('全部难度')
  const [editorOpen, setEditorOpen] = useState(false)
  const [language, setLanguage] = useState('C++ 17')
  const [code, setCode] = useState('#include <iostream>\nusing namespace std;\n\nint main() {\n    int a, b;\n    cin >> a >> b;\n    cout << a + b << "\\n";\n    return 0;\n}')
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [submissionNotice, setSubmissionNotice] = useState('')
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [leaderboardError, setLeaderboardError] = useState('')
  const [leaderboardLoading, setLeaderboardLoading] = useState(true)
  const [realtimeConnected, setRealtimeConnected] = useState(false)

  useEffect(() => {
    let active = true
    const loadLeaderboard = async () => {
      try {
        const entries = await fetchLeaderboard()
        if (active) {
          setLeaderboard(entries)
          setLeaderboardError('')
        }
      } catch (error) {
        if (active) setLeaderboardError(error instanceof Error ? error.message : '排行榜加载失败。')
      } finally {
        if (active) setLeaderboardLoading(false)
      }
    }
    void loadLeaderboard()
    const unsubscribe = subscribeToLeaderboard(() => void loadLeaderboard(), setRealtimeConnected)
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  useEffect(() => {
    const saved = localStorage.getItem(AUTH_SESSION_KEY)
    if (!saved) return

    const restoreSession = async () => {
      try {
        const session = JSON.parse(saved) as AuthSession
        let activeSession = session
        if (session.expires_at && session.expires_at <= Date.now() / 1000) {
          activeSession = await authRequest<AuthSession>('token?grant_type=refresh_token', {
            method: 'POST',
            body: JSON.stringify({ refresh_token: session.refresh_token }),
          })
          persistSession(activeSession)
        }
        const user = await authRequest<AuthUser>('user', {
          headers: { Authorization: `Bearer ${activeSession.access_token}` },
        })
        setAuthUser(user)
      } catch {
        localStorage.removeItem(AUTH_SESSION_KEY)
        setAuthError('登录状态已失效，请重新登录。')
      }
    }

    void restoreSession()
  }, [])

  const openAuth = (mode: 'login' | 'signup' = 'login') => {
    setAuthMode(mode)
    setAuthMessage('')
    setAuthError('')
    setAuthOpen(true)
  }

  const submitAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setAuthBusy(true)
    setAuthError('')
    setAuthMessage('')
    try {
      if (authMode === 'signup') {
        const result = await authRequest<AuthSession | AuthUser>('signup', {
          method: 'POST',
          body: JSON.stringify({
            email: authEmail,
            password: authPassword,
            options: {
              emailRedirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).toString(),
            },
          }),
        })
        if ('access_token' in result) {
          persistSession(result)
          setAuthUser(result.user)
          setAuthOpen(false)
        } else {
          setAuthMessage('注册成功！请检查邮箱并确认后，再回来登录。')
          setAuthMode('login')
        }
      } else {
        const session = await authRequest<AuthSession>('token?grant_type=password', {
          method: 'POST',
          body: JSON.stringify({ email: authEmail, password: authPassword }),
        })
        persistSession(session)
        setAuthUser(session.user)
        setAuthOpen(false)
      }
      setAuthPassword('')
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : '操作失败，请稍后重试。')
    } finally {
      setAuthBusy(false)
    }
  }

  const signOut = async () => {
    try {
      const saved = localStorage.getItem(AUTH_SESSION_KEY)
      if (saved) {
        const session = JSON.parse(saved) as AuthSession
        await authRequest('logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.access_token}` },
        })
      }
      localStorage.removeItem(AUTH_SESSION_KEY)
      setAuthUser(null)
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : '退出登录失败，请稍后重试。')
    }
  }

  const filteredProblems = useMemo(
    () =>
      problems.filter(
        (problem) =>
          (difficulty === '全部难度' || problem.difficulty === difficulty) &&
          (`${problem.id} ${problem.title} ${problem.tags.join(' ')}`)
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [query, difficulty],
  )
  const myLeaderboardEntry = authUser
    ? leaderboard.find((entry) => entry.user_id === authUser.id)
    : undefined

  const navigate = (nextPage: Page) => {
    setPage(nextPage)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const openProblem = (problem: Problem) => {
    setSelectedProblem(problem)
    navigate('problem')
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => navigate('home')} aria-label="返回首页">
          <span className="brand-mark"><Code2 size={21} /></span>
          <span>AoPur <b>新手村</b></span>
        </button>
        <nav className="main-nav" aria-label="主导航">
          <button className={page === 'home' ? 'active' : ''} onClick={() => navigate('home')}>首页</button>
          <button className={page === 'problems' || page === 'problem' ? 'active' : ''} onClick={() => navigate('problems')}>题库</button>
          <button className={page === 'submissions' ? 'active' : ''} onClick={() => navigate('submissions')}>提交记录</button>
          <button className={page === 'ranking' ? 'active' : ''} onClick={() => navigate('ranking')}>排行榜</button>
        </nav>
        <div className="top-actions">
          <button className="icon-button" aria-label="通知"><Bell size={19} /></button>
          {authUser ? (
            <div className="account-controls">
              <span className="user-button"><CircleUserRound size={20} /><span>{authUser.email}</span>
                {authUser.email?.toLowerCase() === '121237193@qq.com' && <i className="red-square-badge" title="特别标识" aria-label="红色方块特别标识" />}
              </span>
              <button className="sign-out-button" onClick={() => void signOut()}>退出</button>
            </div>
          ) : (
            <div className="account-controls">
              <button className="sign-in-button" onClick={() => openAuth('login')}>登录</button>
              <button className="sign-up-button" onClick={() => openAuth('signup')}>注册</button>
            </div>
          )}
        </div>
      </header>

      <main>
        {page === 'home' && (
          <section className="home-layout">
            <div className="home-main">
              <div className="welcome-card">
                <div>
                  <div className="eyebrow"><span className="status-dot" /> 今日状态：社区运行正常</div>
                  <h1>从第一行代码，<br /><span>走向更远的世界。</span></h1>
                  <p>为算法新手打造的练习场。完成题目，积累经验，和伙伴一起成长。</p>
                  <button className="primary-button" onClick={() => navigate('problems')}>
                    开始刷题 <ChevronRight size={17} />
                  </button>
                </div>
                <div className="hero-grid" aria-hidden="true">
                  <div className="grid-orb orb-one" />
                  <div className="grid-orb orb-two" />
                  <div className="code-window">
                    <div className="code-window-bar"><i /><i /><i /></div>
                    <pre><code><b>int</b> main() {'{'}{'\n'}  {'  cout << "Hello, AoPur";'}{'\n'}  <b>return</b> 0;{'\n'} {'}'}</code></pre>
                  </div>
                </div>
              </div>

              <div className="section-heading">
                <div>
                  <span className="section-kicker">DAILY QUEST</span>
                  <h2>每日任务</h2>
                </div>
                <button onClick={() => navigate('problems')}>查看题库 <ChevronRight size={15} /></button>
              </div>
              <div className="quest-grid">
                {[
                  ['基础语法', 'A + B Problem', '完成 1 道入门题', '1001', 72],
                  ['分支与循环', '三角形判断', '连续通过 3 次提交', '1002', 45],
                  ['数学基础', '最大公约数', '掌握数学与枚举', '1003', 18],
                ].map(([tag, title, desc, id, progress]) => (
                  <button className="quest-card" key={String(id)} onClick={() => openProblem(problems.find((p) => p.id === Number(id))!)}>
                    <div className="quest-top"><span>{String(tag)}</span><span className="quest-id">#{id}</span></div>
                    <h3>{title}</h3>
                    <p>{desc}</p>
                    <div className="progress-row"><div className="progress-track"><i style={{ width: `${progress}%` }} /></div><span>{progress}%</span></div>
                  </button>
                ))}
              </div>
            </div>

            <aside className="home-aside">
              <div className="stats-card">
                <div className="aside-title"><span>我的进度</span><LayoutDashboard size={17} /></div>
                <div className="level-row">
                  <div className="level-ring">{myLeaderboardEntry ? `#${leaderboard.indexOf(myLeaderboardEntry) + 1}` : '—'}</div>
                  <div>
                    <strong>{authUser ? authUser.email : '访客'}</strong>
                    <p>{authUser ? `已通过 ${myLeaderboardEntry?.solved_count ?? 0} 道题` : '登录后查看真实学习进度'}</p>
                  </div>
                </div>
                <div className="stats-grid">
                  <div><strong>{myLeaderboardEntry?.solved_count ?? 0}</strong><span>已通过</span></div>
                  <div><strong>{leaderboard.length}</strong><span>榜单用户</span></div>
                  <div><strong>{realtimeConnected ? '实时' : '连接中'}</strong><span>排名状态</span></div>
                </div>
              </div>

              <div className="rank-card">
                <div className="aside-title"><span>实时排行</span><Trophy size={17} /></div>
                {leaderboard.slice(0, 5).map((entry, index) => (
                  <div className="rank-row" key={entry.user_id}>
                    <span className={`rank-number ${index === 0 ? 'gold' : ''}`}>{index + 1}</span>
                    <span className="rank-avatar">{entry.username.slice(0, 1)}</span>
                    <span className="rank-name">{entry.username}{entry.has_red_square && <i className="red-square-badge" aria-label="红色方块特别标识" />}</span>
                    <strong>{entry.solved_count}</strong>
                  </div>
                ))}
                {leaderboardLoading && <p className="rank-empty">正在加载排名…</p>}
                {!leaderboardLoading && !leaderboard.length && !leaderboardError && <p className="rank-empty">还没有通过题目，快来成为第一个 AC 的人吧。</p>}
                {leaderboardError && <p className="rank-empty rank-error">{leaderboardError}</p>}
                <span className={`realtime-indicator ${realtimeConnected ? 'online' : ''}`}>{realtimeConnected ? '实时更新中' : '连接中…'}</span>
              </div>
            </aside>
          </section>
        )}

        {page === 'problems' && (
          <section className="page-container">
            <div className="page-header">
              <div><span className="section-kicker">PROBLEM LIST</span><h1>题库</h1></div>
              <div className="search-box"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索题目、编号或标签" /></div>
            </div>
            <div className="filter-row">
              {['全部难度', '入门', '普及-', '普及', '提高'].map((item) => (
                <button key={item} className={difficulty === item ? 'active' : ''} onClick={() => setDifficulty(item)}>{item}</button>
              ))}
            </div>
            <div className="problem-table">
              <div className="table-head"><span>状态</span><span>题号</span><span>题目</span><span>难度</span><span>标签</span><span>通过率</span></div>
              {filteredProblems.map((problem) => (
                <button className="table-row" key={problem.id} onClick={() => openProblem(problem)}>
                  <span className="solve-state">{problem.id === 1001 ? <ShieldCheck size={18} /> : null}</span>
                  <span className="problem-id">#{problem.id}</span>
                  <strong>{problem.title}</strong>
                  <span className={`difficulty ${problem.difficulty}`}>{problem.difficulty}</span>
                  <span className="tag-list">{problem.tags.map((tag) => <i key={tag}>{tag}</i>)}</span>
                  <span className="accept-rate">{Math.round((problem.accepted / problem.submissions) * 100)}%</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {page === 'problem' && (
          <section className="problem-layout">
            <article className="problem-document">
              <div className="problem-breadcrumb">题库 <ChevronRight size={13} /> #{selectedProblem.id}</div>
              <h1>{selectedProblem.title}</h1>
              <div className="problem-meta">
                <span>时间限制：<b>{selectedProblem.timeLimit}</b></span>
                <span>内存限制：<b>{selectedProblem.memoryLimit}</b></span>
                <span>难度：<b>{selectedProblem.difficulty}</b></span>
              </div>
              <section><h2>题目描述</h2><p>{selectedProblem.description}</p></section>
              <section><h2>输入格式</h2><p>{selectedProblem.input}</p></section>
              <section><h2>输出格式</h2><p>{selectedProblem.output}</p></section>
              <section>
                <h2>输入样例</h2><pre>{selectedProblem.sampleInput}</pre>
                <h2>输出样例</h2><pre>{selectedProblem.sampleOutput}</pre>
              </section>
            </article>
            <aside className="problem-side">
              <button className="submit-button" onClick={() => { setSubmissionNotice(''); setEditorOpen(true) }}><Code2 size={18} /> 提交代码</button>
              <div className="info-card">
                <div className="aside-title"><span>题目统计</span></div>
                <div className="info-stat"><span>通过人数</span><strong>{selectedProblem.accepted}</strong></div>
                <div className="info-stat"><span>提交次数</span><strong>{selectedProblem.submissions}</strong></div>
                <div className="info-stat"><span>通过率</span><strong>{Math.round((selectedProblem.accepted / selectedProblem.submissions) * 100)}%</strong></div>
              </div>
              <div className="info-card">
                <div className="aside-title"><span>标签</span></div>
                <div className="detail-tags">{selectedProblem.tags.map((tag) => <i key={tag}>{tag}</i>)}</div>
              </div>
            </aside>
          </section>
        )}

        {page === 'submissions' && (
          <section className="page-container">
            <div className="page-header"><div><span className="section-kicker">SUBMISSIONS</span><h1>提交记录</h1></div></div>
            <div className="submission-table">
              <div className="submission-head"><span>提交编号</span><span>题目</span><span>语言</span><span>状态</span><span>耗时</span><span>提交时间</span></div>
            <p className="submission-empty">暂时没有真实提交记录。接入安全判题服务后，评测结果才会显示在这里。</p>
            </div>
          </section>
        )}

        {page === 'ranking' && (
          <section className="page-container ranking-page">
            <div className="page-header"><div><span className="section-kicker">RANKING</span><h1>排行榜</h1></div></div>
            <div className="full-ranking">
              <div className="full-rank-head"><span>名次</span><span>用户</span><span>通过题目</span></div>
              {leaderboard.map((entry, index) => (
                <div className="full-rank-row" key={entry.user_id}>
                  <span className={`rank-number ${index === 0 ? 'gold' : ''}`}>{index + 1}</span>
                  <span className="rank-avatar">{entry.username.slice(0, 1)}</span>
                  <strong>{entry.username}{entry.has_red_square && <i className="red-square-badge" aria-label="红色方块特别标识" />}</strong>
                  <span><b>{entry.solved_count}</b> 题</span>
                </div>
              ))}
              {leaderboardLoading && <p className="ranking-empty">正在加载排名…</p>}
              {!leaderboardLoading && !leaderboard.length && !leaderboardError && <p className="ranking-empty">目前没有 AC 记录。完成首道题目后，排行榜就会出现。</p>}
              {leaderboardError && <p className="ranking-empty rank-error">{leaderboardError}</p>}
              <div className="ranking-status"><span className={`realtime-indicator ${realtimeConnected ? 'online' : ''}`}>{realtimeConnected ? '实时更新中' : '连接中…'}</span></div>
            </div>
          </section>
        )}
      </main>

      {editorOpen && (
        <div className="editor-overlay" role="dialog" aria-modal="true">
          <div className="code-editor">
            <div className="editor-header">
              <div><span className="editor-problem">#{selectedProblem.id}</span><strong>{selectedProblem.title}</strong></div>
              <button onClick={() => setEditorOpen(false)} aria-label="关闭">×</button>
            </div>
            <div className="editor-toolbar">
              <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                <option>C++ 17</option><option>C++ 20</option><option>Python 3</option><option>Java 17</option>
              </select>
              <button onClick={() => setSubmissionNotice('尚未接入安全判题服务，代码没有提交，也不会计入排行榜。')}>提交评测</button>
            </div>
            {submissionNotice && <p className="submission-notice" role="status">{submissionNotice}</p>}
            <textarea value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} />
          </div>
        </div>
      )}

      {authOpen && (
        <div className="editor-overlay" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setAuthOpen(false)
        }}>
          <section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
            <button className="auth-close" onClick={() => setAuthOpen(false)} aria-label="关闭">×</button>
            <div className="auth-brand"><span className="brand-mark"><Code2 size={20} /></span><span>AoPur <b>新手村</b></span></div>
            <h2 id="auth-title">{authMode === 'login' ? '欢迎回来' : '创建你的账号'}</h2>
            <p className="auth-subtitle">{authMode === 'login' ? '登录后继续你的算法学习之旅' : '注册账号，保存你的学习进度'}</p>
            <form onSubmit={submitAuth}>
              <label htmlFor="auth-email">邮箱</label>
              <input id="auth-email" type="email" autoComplete="email" required value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} placeholder="name@example.com" />
              <label htmlFor="auth-password">密码</label>
              <input id="auth-password" type="password" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} minLength={6} required value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} placeholder="至少 6 位密码" />
              {authError && <p className="auth-error" role="alert">{authError}</p>}
              {authMessage && <p className="auth-success" role="status">{authMessage}</p>}
              <button className="auth-submit" type="submit" disabled={authBusy}>{authBusy ? '请稍候…' : authMode === 'login' ? '登录' : '注册'}</button>
            </form>
            <p className="auth-switch">
              {authMode === 'login' ? '还没有账号？' : '已经有账号？'}
              <button onClick={() => { setAuthMode(authMode === 'login' ? 'signup' : 'login'); setAuthError(''); setAuthMessage('') }}>
                {authMode === 'login' ? '立即注册' : '去登录'}
              </button>
            </p>
          </section>
        </div>
      )}
    </div>
  )
}

export default App
