import { useEffect, useState } from 'react'
import { useAppStore } from './store/useAppStore'
import type { ActivityDefinition } from './domain/model'

const iconOptions = [
  ['feather', '鹅毛笔', 'feather-pen-original.png'],
  ['book', '书本', 'study-book-clean.png'],
  ['gym', '健身', 'review/gym.webp'],
  ['star', '星星', 'review/star.webp']
] as const

export function ActivitySelect({ value, onChange, includeInactive = false }: { value: string; onChange: (value: string) => void; includeInactive?: boolean }) {
  const activities = useAppStore((state) => state.activities)
  const save = useAppStore((state) => state.saveActivities)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [counts, setCounts] = useState(true)
  useEffect(() => {
    if (!includeInactive && !activities.some((item) => item.name === value && item.active) && value !== '创作连接') {
      onChange(activities.find((item) => item.active)?.name ?? '')
    }
  }, [activities, value, includeInactive, onChange])
  async function add() {
    const trimmed = name.trim()
    if (!trimmed) return
    await save([...activities, { id: crypto.randomUUID(), name: trimmed, icon: 'feather', countsAsGoal: counts, active: true }])
    if (!useAppStore.getState().error) { onChange(trimmed); setAdding(false); setName('') }
  }
  return <div className="activity-selector"><label>活动类型<select value={value} onChange={(event) => onChange(event.target.value)}><option value="" disabled>请选择类型</option>{!activities.some((item) => item.name === value) && value && <option>{value}</option>}{activities.filter((item) => item.active || includeInactive || item.name === value).map((item) => <option key={item.id}>{item.name}</option>)}</select></label><button type="button" className="text-button" onClick={() => setAdding(!adding)}>{adding ? '收起' : '＋ 新增类型'}</button>{adding && <div className="activity-add"><label>名称<input value={name} maxLength={16} onChange={(event) => setName(event.target.value)} placeholder="例如：听力练习" /></label><label className="check-label"><input type="checkbox" checked={counts} onChange={(event) => setCounts(event.target.checked)} />计入创作目标</label><button type="button" className="secondary-button" onClick={() => void add()}>添加并选择</button></div>}</div>
}

export function ActivityManager() {
  const activities = useAppStore((state) => state.activities)
  const save = useAppStore((state) => state.saveActivities)
  const [draft, setDraft] = useState(activities)
  const [notice, setNotice] = useState('')
  useEffect(() => setDraft(activities), [activities])
  function update(id: string, patch: Partial<ActivityDefinition>) {
    setDraft((items) => items.map((item) => item.id === id ? { ...item, ...patch } : item))
    setNotice('')
  }
  function move(index: number, offset: number) {
    const next = [...draft]
    if (index + offset < 0 || index + offset >= next.length) return
    ;[next[index], next[index + offset]] = [next[index + offset], next[index]]
    setDraft(next)
  }
  return <details className="activity-manager"><summary>管理活动类型 · 名称、图标与统计口径</summary><p className="muted-copy">改名会同步历史显示；是否计入目标只影响之后新增的记录。停用不删除历史。</p>{draft.map((item, index) => <div className="activity-management-row" key={item.id}><div className="activity-name-row"><img src={`${import.meta.env.BASE_URL}assets/${iconOptions.find(([icon]) => icon === item.icon)?.[2]}`} alt="" /><input aria-label={`类型名称 ${item.name}`} value={item.name} maxLength={16} onChange={(event) => update(item.id, { name: event.target.value })} /><button type="button" className="text-button" aria-label={`上移 ${item.name}`} disabled={index === 0} onClick={() => move(index, -1)}>↑</button><button type="button" className="text-button" aria-label={`下移 ${item.name}`} disabled={index === draft.length - 1} onClick={() => move(index, 1)}>↓</button></div><div className="activity-settings-row"><select aria-label={`${item.name}的图标`} value={item.icon} onChange={(event) => update(item.id, { icon: event.target.value as ActivityDefinition['icon'] })}>{iconOptions.map(([icon, label]) => <option key={icon} value={icon}>{label}</option>)}</select><label className="check-label"><input type="checkbox" checked={item.countsAsGoal} onChange={(event) => update(item.id, { countsAsGoal: event.target.checked })} />计入目标</label><label className="check-label"><input type="checkbox" checked={item.active} onChange={(event) => update(item.id, { active: event.target.checked })} />启用</label></div></div>)}<button className="secondary-button" type="button" onClick={async () => { await save(draft); if (!useAppStore.getState().error) setNotice('类型设置已保存') }}>保存类型设置</button><p role="status">{notice}</p></details>
}
