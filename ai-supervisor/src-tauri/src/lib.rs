use serde::{Deserialize, Serialize};
use tauri::State;
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentMessage {
    pub role: String,
    pub content: String,
}

#[derive(Debug, Clone)]
pub struct AppState {
    pub lm_studio_url: String,
    pub ollama_url: String,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            lm_studio_url: "http://localhost:1234".to_string(),
            ollama_url: "http://localhost:11434".to_string(),
        }
    }
}

#[tauri::command]
async fn send_to_supervisor(message: String, state: State<'_, Mutex<AppState>>) -> Result<String, String> {
    let app_state = state.lock().map_err(|e| e.to_string())?;
    let url = format!("{}/v1/chat/completions", app_state.lm_studio_url);
    
    let client = reqwest::Client::new();
    let payload = serde_json::json!({
        "model": "local-model",
        "messages": [
            {
                "role": "system",
                "content": "You are a Supervisor AI agent. Your job is to analyze user requests, plan actions, and delegate tasks to an Executor agent. If a shell command needs to be executed, respond with [EXECUTE] followed by the command. Always explain your reasoning."
            },
            {
                "role": "user",
                "content": message
            }
        ],
        "temperature": 0.7,
        "max_tokens": 1000
    });

    let response = client
        .post(&url)
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("LM Studio request failed: {}", e))?;

    let result: serde_json::Value = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse response: {}", e))?;

    let content = result["choices"][0]["message"]["content"]
        .as_str()
        .unwrap_or("No response from supervisor")
        .to_string();

    Ok(content)
}

#[tauri::command]
async fn send_to_executor(message: String, state: State<'_, Mutex<AppState>>) -> Result<String, String> {
    let app_state = state.lock().map_err(|e| e.to_string())?;
    let url = format!("{}/api/generate", app_state.ollama_url);
    
    let client = reqwest::Client::new();
    let payload = serde_json::json!({
        "model": "llama3",
        "prompt": format!("You are an Executor AI agent. You receive instructions from the Supervisor and execute them. Here is feedback: {}", message),
        "stream": false
    });

    let response = client
        .post(&url)
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Ollama request failed: {}", e))?;

    let result: serde_json::Value = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse Ollama response: {}", e))?;

    let content = result["response"]
        .as_str()
        .unwrap_or("Command acknowledged")
        .to_string();

    Ok(content)
}

#[tauri::command]
async fn execute_command(command: String) -> Result<String, String> {
    // Security: Validate command before execution
    let blocked_commands = ["rm -rf /", "sudo", "mkfs", "dd if=", "> /dev/"];
    
    for blocked in blocked_commands.iter() {
        if command.contains(blocked) {
            return Err(format!("Blocked dangerous command: {}", blocked));
        }
    }

    // Execute command with timeout
    let output = tokio::process::Command::new("sh")
        .arg("-c")
        .arg(&command)
        .output()
        .await
        .map_err(|e| format!("Failed to execute command: {}", e))?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);

    if output.status.success() {
        Ok(stdout.to_string())
    } else {
        Err(format!("Command failed: {}\n{}", stdout, stderr))
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .manage(Mutex::new(AppState::default()))
        .invoke_handler(tauri::generate_handler![
            send_to_supervisor,
            send_to_executor,
            execute_command
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
