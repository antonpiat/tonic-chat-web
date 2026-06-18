use crate::proto::Message;
use std::collections::HashMap;
use tokio::sync::{RwLock, mpsc};

pub struct ChatState {
    peers: HashMap<String, mpsc::Sender<Message>>,
}

impl ChatState {
    pub fn new() -> Self {
        Self {
            peers: HashMap::new(),
        }
    }

    pub async fn join(&mut self, username: String) -> mpsc::Receiver<Message> {
        let (tx, rx) = mpsc::channel(64);
        self.peers.insert(username.clone(), tx);
        self.announce_join(&username).await;
        rx
    }

    pub async fn leave(&mut self, username: &str) {
        if self.peers.remove(username).is_some() {
            self.announce_leave(username).await;
        }
    }

    pub async fn broadcast(&self, message: &Message) {
        for (name, tx) in &self.peers {
            if tx.send(message.clone()).await.is_err() {
                println!("Failed to send message to {name}.");
            }
        }
    }

    async fn announce_join(&self, username: &str) {
        let join_message = Message {
            username: "System".to_string(),
            message: format!("{username} joined this chat"),
        };
        self.broadcast(&join_message).await;
    }

    async fn announce_leave(&self, username: &str) {
        let leave_message = Message {
            username: "System".to_string(),
            message: format!("{username} left the chat"),
        };
        self.broadcast(&leave_message).await;
    }
}

pub type SharedChatState = std::sync::Arc<RwLock<ChatState>>;
