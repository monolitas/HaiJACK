import { useState, useEffect, useRef } from 'react'
import { Send, Terminal, Shield, Play, CheckCircle, XCircle, Cpu, Activity } from 'lucide-react'
import { invoke } from '@tauri-apps/api/core'
import './styles.css'

type Message = {
  role: 'user' | 'supervisor' | 'executor' | 'system'
  content: string
  timestamp: number
}

type ExecutionRequest = {
  id: string
  command: string
  reason: string
  status: 'pending' | 'approved' | 'rejected' | 'completed'
  output?: string
}

function App() {
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [pendingRequest, setPendingRequest] = useState<ExecutionRequest | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const terminalEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages, pendingRequest])

  const handleSend = async () => {
    if (!input.trim() || isProcessing) return

    const userMsg: Message = { role: 'user', content: input, timestamp: Date.now() }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setIsProcessing(true)

    try {
      // Send to Supervisor (LM Studio)
      const response = await invoke('send_to_supervisor', { message: input })
      
      const supervisorMsg: Message = { 
        role: 'supervisor', 
        content: typeof response === 'string' ? response : JSON.stringify(response), 
        timestamp: Date.now() 
      }
      setMessages(prev => [...prev, supervisorMsg])

      // Check if supervisor requested execution
      if (typeof response === 'string' && response.includes('[EXECUTE]')) {
        const cmdMatch = response.match(/\[EXECUTE\] (.+)/)
        if (cmdMatch) {
          const request: ExecutionRequest = {
            id: Date.now().toString(),
            command: cmdMatch[1],
            reason: 'Supervisor identified a necessary system action.',
            status: 'pending'
          }
          setPendingRequest(request)
        }
      }
    } catch (error) {
      const errorMsg: Message = { role: 'system', content: `Error: ${error}`, timestamp: Date.now() }
      setMessages(prev => [...prev, errorMsg])
    } finally {
      setIsProcessing(false)
    }
  }

  const handleApprove = async () => {
    if (!pendingRequest) return
    
    setPendingRequest(prev => prev ? { ...prev, status: 'approved' } : null)
    
    try {
      const output = await invoke('execute_command', { command: pendingRequest.command })
      
      const execMsg: Message = { 
        role: 'executor', 
        content: `Executed: ${pendingRequest.command}\nOutput:\n${output}`, 
        timestamp: Date.now() 
      }
      setMessages(prev => [...prev, execMsg])
      
      await invoke('send_to_executor', { message: `Command executed successfully. Output: ${output}` })
      setPendingRequest(null)
    } catch (error) {
      const errorMsg: Message = { role: 'system', content: `Execution failed: ${error}`, timestamp: Date.now() }
      setMessages(prev => [...prev, errorMsg])
      setPendingRequest(null)
    }
  }

  const handleReject = () => {
    setPendingRequest(prev => prev ? { ...prev, status: 'rejected' } : null)
    setMessages(prev => [...prev, { 
      role: 'system', 
      content: 'Command rejected by user.', 
      timestamp: Date.now() 
    }])
    setPendingRequest(null)
  }

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo-area">
          <Cpu className="icon" />
          <h1>NEURAL<span className="highlight">SUPERVISOR</span></h1>
        </div>
        <div className="status-bar">
          <div className="status-item">
            <Activity size={16} className="status-dot" />
            <span>LM Studio: Connected</span>
          </div>
          <div className="status-item">
            <Terminal size={16} className="status-dot active" />
            <span>Ollama: Ready</span>
          </div>
        </div>
      </header>

      <main className="main-grid">
        <section className="panel supervisor-panel">
          <div className="panel-header">
            <Shield size={20} />
            <h2>Supervisor Agent</h2>
            <span className="badge">LM Studio</span>
          </div>
          
          <div className="chat-window">
            {messages.filter(m => ['user', 'supervisor', 'system'].includes(m.role)).map((msg, i) => (
              <div key={i} className={`message-bubble ${msg.role}`}>
                <div className="message-meta">
                  <span className="role-label">{msg.role.toUpperCase()}</span>
                  <span className="time">{new Date(msg.timestamp).toLocaleTimeString()}</span>
                </div>
                <div className="message-content">{msg.content}</div>
              </div>
            ))}
            {isProcessing && (
              <div className="message-bubble system loading">
                <div className="typing-indicator">
                  <span></span><span></span><span></span>
                </div>
                <span>Supervisor thinking...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="input-area">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Describe your goal..."
              disabled={isProcessing || !!pendingRequest}
            />
            <button onClick={handleSend} disabled={isProcessing || !input.trim() || !!pendingRequest}>
              <Send size={18} />
            </button>
          </div>
        </section>

        <section className="panel executor-panel">
          <div className="panel-header">
            <Terminal size={20} />
            <h2>Executor Agent</h2>
            <span className="badge warning">Ollama + Shell</span>
          </div>

          <div className="terminal-window">
            <div className="terminal-header">
              <span>bash — local-host</span>
              <div className="terminal-controls">
                <div className="dot red"></div>
                <div className="dot yellow"></div>
                <div className="dot green"></div>
              </div>
            </div>
            <div className="terminal-content">
              {messages.filter(m => m.role === 'executor').map((msg, i) => (
                <div key={i} className="terminal-line">
                  <span className="prompt">$</span> {msg.content}
                </div>
              ))}
              {pendingRequest && (
                <div className="terminal-line waiting">
                  <span className="prompt">!</span> Waiting for approval...
                </div>
              )}
              <div ref={terminalEndRef} />
            </div>
          </div>

          {pendingRequest && (
            <div className="approval-card">
              <div className="approval-header">
                <Shield className="warning-icon" />
                <h3>Execution Request</h3>
              </div>
              <div className="approval-body">
                <p className="reason">{pendingRequest.reason}</p>
                <code className="command-block">{pendingRequest.command}</code>
              </div>
              <div className="approval-actions">
                <button className="btn-reject" onClick={handleReject}>
                  <XCircle size={18} /> Reject
                </button>
                <button className="btn-approve" onClick={handleApprove}>
                  <CheckCircle size={18} /> Approve & Run
                </button>
              </div>
            </div>
          )}
          
          {!pendingRequest && !isProcessing && (
            <div className="idle-state">
              <Play size={48} className="idle-icon" />
              <p>Ready for instructions</p>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

export default App
