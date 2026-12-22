import { useEffect, useState } from 'react'

function App() {
  const [farms, setFarms] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState({
    name: '',
    location: '',
    area_acres: '',
    crop_type: ''
  })

  async function loadFarms() {
    try {
      setError('')
      const response = await fetch('/api/farms')

      if (!response.ok) throw new Error('Unable to load farms')

      const data = await response.json()
      setFarms(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadFarms()
  }, [])

  async function addFarm(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch('/api/farms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          area_acres: Number(form.area_acres),
          crop_type: form.crop_type || null
        })
      })

      if (!response.ok) {
        const result = await response.json()
        throw new Error(result.detail || 'Could not register farm')
      }

      const newFarm = await response.json()
      setFarms(current => [newFarm, ...current])
      setForm({ name: '', location: '', area_acres: '', crop_type: '' })
      setShowForm(false)
      setMessage('Farm registered successfully.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function deleteFarm(id) {
    if (!window.confirm('Delete this farm record?')) return

    try {
      const response = await fetch(`/api/farms/${id}`, {
        method: 'DELETE'
      })

      if (!response.ok) throw new Error('Could not delete farm')

      setFarms(current => current.filter(farm => farm.id !== id))
      setMessage('Farm deleted successfully.')
    } catch (err) {
      setError(err.message)
    }
  }

  const totalArea = farms.reduce(
    (total, farm) => total + farm.area_acres, 0
  )

  const cropCount = new Set(
    farms.map(farm => farm.crop_type).filter(Boolean)
  ).size

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">🌱</span>
          <span>AgriOps</span>
        </div>

        <div className="menu-title">WORKSPACE</div>

        <a className="nav active" href="#dashboard">▦ Dashboard</a>
        <a className="nav" href="#farms">🌾 Farm Management</a>

        <div className="sidebar-footer">
          <div className="avatar">AD</div>
          <div>
            <strong>Farm Admin</strong>
            <small>Administrator</small>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="header">
          <div>
            <p className="eyebrow">SMART AGRICULTURE PLATFORM</p>
            <h1>Farm Overview</h1>
            <p className="subtitle">
              Manage your agricultural operations in one place.
            </p>
          </div>

          <div className="system-status">
            <span className="status-dot"></span>
            API Connected
          </div>
        </header>

        <section className="stats" id="dashboard">
          <div className="stat-card">
            <span>Total Farms</span>
            <strong>{farms.length}</strong>
            <small>Registered farms</small>
          </div>

          <div className="stat-card">
            <span>Cultivated Area</span>
            <strong>{totalArea.toFixed(2)} <small>Acres</small></strong>
            <small>Combined farm area</small>
          </div>

          <div className="stat-card">
            <span>Crop Varieties</span>
            <strong>{cropCount}</strong>
            <small>Recorded crop types</small>
          </div>
        </section>

        {error && <div className="alert error">{error}</div>}
        {message && <div className="alert success">{message}</div>}

        <section className="panel" id="farms">
          <div className="panel-header">
            <div>
              <h2>Registered Farms</h2>
              <p>Live records from the AgriOps database</p>
            </div>

            <button className="primary-button"
              onClick={() => setShowForm(true)}>
              + Register Farm
            </button>
          </div>

          {loading ? (
            <div className="empty">Loading farm records...</div>
          ) : farms.length === 0 ? (
            <div className="empty">
              <div className="empty-icon">🌾</div>
              <strong>No farms registered yet</strong>
              <p>Register your first farm to get started.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Farm Name</th>
                    <th>Location</th>
                    <th>Crop</th>
                    <th>Area</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {farms.map(farm => (
                    <tr key={farm.id}>
                      <td><strong>{farm.name}</strong></td>
                      <td>{farm.location}</td>
                      <td>{farm.crop_type || 'Not specified'}</td>
                      <td>{farm.area_acres} acres</td>
                      <td>
                        <button
                          className="delete-button"
                          onClick={() => deleteFarm(farm.id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {showForm && (
          <div className="modal-backdrop">
            <div className="modal">
              <h2>Register a Farm</h2>
              <p>Add a new farm to your agricultural portfolio.</p>

              <form onSubmit={addFarm}>
                <label>Farm Name</label>
                <input
                  required minLength="2"
                  placeholder="Example: North Farm"
                  value={form.name}
                  onChange={e => setForm({...form, name: e.target.value})}
                />

                <label>Location</label>
                <input
                  required minLength="2"
                  placeholder="Example: Trichy"
                  value={form.location}
                  onChange={e => setForm({...form, location: e.target.value})}
                />

                <label>Area (acres)</label>
                <input
                  required type="number" min="0.01" step="0.01"
                  placeholder="Example: 5"
                  value={form.area_acres}
                  onChange={e => setForm({...form, area_acres: e.target.value})}
                />

                <label>Crop Type</label>
                <input
                  placeholder="Example: Paddy"
                  value={form.crop_type}
                  onChange={e => setForm({...form, crop_type: e.target.value})}
                />

                <div className="modal-actions">
                  <button type="button" className="secondary-button"
                    onClick={() => setShowForm(false)}>
                    Cancel
                  </button>
                  <button className="primary-button" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Farm'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <footer>AgriOps © 2026 · Smart Farm Management Platform</footer>
      </main>
    </div>
  )
}

export default App
