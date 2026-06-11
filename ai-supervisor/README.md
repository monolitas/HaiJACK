# Neural Supervisor - Local Multi-Agent AI System

A Tauri-based desktop application that orchestrates two local AI agents (Supervisor + Executor) with secure shell access.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Tauri Desktop App                        │
├──────────────────────┬──────────────────────────────────────┤
│   Supervisor Agent   │     Executor Agent                   │
│   (LM Studio)        │     (Ollama + Shell)                 │
│   - Planning         │     - Command Generation             │
│   - Reasoning        │     - Execution                      │
│   - Critique         │     - Feedback                       │
├──────────────────────┴──────────────────────────────────────┤
│              Human Supervision Layer (Approval UI)          │
└─────────────────────────────────────────────────────────────┘
```

## Prerequisites

1. **LM Studio** - Download from https://lmstudio.ai/
   - Load a reasoning model (Llama-3-70B, Qwen-2.5-Coder, etc.)
   - Start Local Server on port 1234

2. **Ollama** - Download from https://ollama.ai/
   ```bash
   # Install and pull a model
   ollama pull llama3
   ```

3. **Rust** - Install from https://rustup.rs/
4. **Node.js** v18+ 

## Installation

```bash
cd ai-supervisor

# Install frontend dependencies
npm install

# Run in development mode
npm run tauri dev
```

## Features

### Dual-Agent System
- **Supervisor**: Analyzes requests, plans actions, delegates tasks
- **Executor**: Generates and runs shell commands, reports results

### Security Features
- Command blocklist prevents dangerous operations
- Human approval required before execution
- Scoped shell access
- Directory restrictions (configurable)

### UI Components
- Split-screen chat interface
- Live terminal output
- Approval modal for commands
- Status indicators for both agents

## Workflow

1. User describes goal in Supervisor panel
2. Supervisor analyzes and may request command execution
3. Command appears in approval card with explanation
4. User reviews and approves/rejects
5. Executor runs command and displays output
6. Results fed back to Supervisor for next iteration

## Customization

### Change Models
Edit `src-tauri/src/lib.rs`:
- LM Studio model: Change `"local-model"` in `send_to_supervisor`
- Ollama model: Change `"llama3"` in `send_to_executor`

### Adjust Security
Modify blocked commands list in `execute_command`:
```rust
let blocked_commands = ["rm -rf /", "sudo", "mkfs", ...];
```

### API Endpoints
Update in `AppState::default()`:
- `lm_studio_url`: Default `http://localhost:1234`
- `ollama_url`: Default `http://localhost:11434`

## Building for Production

```bash
npm run tauri build
```

Outputs binaries in `src-tauri/target/release/bundle/`

## Safety Notes

⚠️ **Important**: This system grants AI access to your shell. Always:
- Review commands before approving
- Run in a sandboxed environment for testing
- Keep backups of important data
- Never use with untrusted prompts

## Tech Stack

- **Frontend**: React 18, TypeScript, Tailwind CSS
- **Backend**: Rust, Tauri 2.0, Tokio
- **AI**: LM Studio (Supervisor), Ollama (Executor)
- **UI**: Lucide Icons, Custom CSS

## License

MIT
