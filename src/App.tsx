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

const ranking = [
  ['1', 'Leaf', '1280', '486', '186'],
  ['2', '星河', '1245', '451', '173'],
  ['3', 'LittleCode', '1198', '429', '169'],
  ['4', 'Hikari', '1162', '402', '158'],
  ['5', '夜行者', '1088', '376', '147'],
  ['6', '橘子汽水', '1042', '348', '139'],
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
              <span className="user-button"><CircleUserRound size={20} /><span>{authUser.email}</span></span>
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
                  <div className="level-ring">Lv.4</div>
                  <div><strong>新手法师</strong><p>经验值 420 / 600</p></div>
                </div>
                <div className="level-track"><i /></div>
                <div className="stats-grid">
                  <div><strong>12</strong><span>已通过</span></div>
                  <div><strong>28</strong><span>提交次数</span></div>
                  <div><strong>4</strong><span>连续打卡</span></div>
                </div>
              </div>

              <div className="rank-card">
                <div className="aside-title"><span>本周排行</span><Trophy size={17} /></div>
                {ranking.slice(0, 5).map((row) => (
                  <button className="rank-row" key={row[1]} onClick={() => navigate('ranking')}>
                    <span className={`rank-number ${row[0] === '1' ? 'gold' : ''}`}>{row[0]}</span>
                    <span className="rank-avatar">{row[1].slice(0, 1)}</span>
                    <span className="rank-name">{row[1]}</span>
                    <strong>{row[2]}</strong>
                  </button>
                ))}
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
              <button className="submit-button" onClick={() => setEditorOpen(true)}><Code2 size={18} /> 提交代码</button>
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
              {[
                ['#4821', 'A + B Problem', 'C++ 17', 'Accepted', '62 ms', '今天 09:42'],
                ['#4818', '三角形判断', 'C++ 17', 'Wrong Answer', '18 ms', '昨天 21:16'],
                ['#4809', '最大公约数', 'C++ 17', 'Accepted', '41 ms', '昨天 18:03'],
                ['#4796', '递归求阶乘', 'Python 3', 'Accepted', '73 ms', '2026-12-24'],
              ].map((row) => (
                <div className="submission-row" key={row[0]}>
                  <span>{row[0]}</span><strong>{row[1]}</strong><span>{row[2]}</span>
                  <span className={row[3] === 'Accepted' ? 'accepted' : 'wrong'}>{row[3]}</span>
                  <span>{row[4]}</span><span>{row[5]}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {page === 'ranking' && (
          <section className="page-container ranking-page">
            <div className="page-header"><div><span className="section-kicker">RANKING</span><h1>排行榜</h1></div></div>
            <div className="rank-podium">
              {[ranking[1], ranking[0], ranking[2]].map((row, index) => (
                <div className={`podium-card place-${index === 1 ? 1 : index === 0 ? 2 : 3}`} key={row[1]}>
                  <span className="podium-place">{index === 1 ? '1' : index === 0 ? '2' : '3'}</span>
                  <div className="podium-avatar">{row[1].slice(0, 1)}</div>
                  <strong>{row[1]}</strong><span>{row[2]} EXP</span>
                </div>
              ))}
            </div>
            <div className="full-ranking">
              {ranking.map((row) => (
                <div className="full-rank-row" key={row[1]}>
                  <span className="rank-number">{row[0]}</span><span className="rank-avatar">{row[1].slice(0, 1)}</span>
                  <strong>{row[1]}</strong><span><b>{row[3]}</b> 通过题目</span><span><b>{row[4]}</b> 连续提交</span><strong className="exp">{row[2]} EXP</strong>
                </div>
              ))}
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
              <button onClick={() => { setEditorOpen(false); navigate('submissions') }}>提交评测</button>
            </div>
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
