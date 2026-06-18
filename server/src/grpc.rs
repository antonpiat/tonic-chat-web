use crate::proto::{ChatService, ChatServiceServer, ConnectionRequest, Empty, LeaveRequest, Message};
use crate::state::SharedChatState;
use std::pin::Pin;
use std::task::{Context, Poll};
use tokio_stream::{Stream, wrappers::ReceiverStream};
use tonic::{Request, Response, Status};

pub struct GrpcChatServer {
    state: SharedChatState,
}

impl GrpcChatServer {
    pub fn new(state: SharedChatState) -> Self {
        Self { state }
    }

    pub fn into_service(self) -> ChatServiceServer<Self> {
        ChatServiceServer::new(self)
    }
}

struct GuardedReceiverStream {
    inner: ReceiverStream<Result<Message, Status>>,
    state: SharedChatState,
    username: String,
}

impl Stream for GuardedReceiverStream {
    type Item = Result<Message, Status>;

    fn poll_next(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Option<Self::Item>> {
        Pin::new(&mut self.inner).poll_next(cx)
    }
}

impl Drop for GuardedReceiverStream {
    fn drop(&mut self) {
        let state = self.state.clone();
        let username = self.username.clone();
        tokio::spawn(async move {
            state.write().await.leave(&username).await;
            println!("{username} stream closed.");
        });
    }
}

#[tonic::async_trait]
impl ChatService for GrpcChatServer {
    type ConnectToServerStream =
        Pin<Box<dyn Stream<Item = Result<Message, Status>> + Send + Sync + 'static>>;

    async fn connect_to_server(
        &self,
        request: Request<ConnectionRequest>,
    ) -> Result<Response<Self::ConnectToServerStream>, Status> {
        let username = request.into_inner().username;
        let (stream_tx, stream_rx) = tokio::sync::mpsc::channel(64);

        let mut rx = self.state.write().await.join(username.clone()).await;

        println!("{username} connected via gRPC.");

        tokio::spawn(async move {
            loop {
                tokio::select! {
                    message = rx.recv() => {
                        match message {
                            Some(msg) => {
                                if stream_tx.send(Ok(msg)).await.is_err() {
                                    break;
                                }
                            }
                            None => break,
                        }
                    }
                    _ = stream_tx.closed() => break,
                }
            }
        });

        let guarded = GuardedReceiverStream {
            inner: ReceiverStream::new(stream_rx),
            state: self.state.clone(),
            username,
        };

        Ok(Response::new(Box::pin(guarded)))
    }

    async fn send_message(&self, request: Request<Message>) -> Result<Response<Empty>, Status> {
        let message = request.into_inner();
        self.state.read().await.broadcast(&message).await;
        Ok(Response::new(Empty {}))
    }

    async fn leave(&self, request: Request<LeaveRequest>) -> Result<Response<Empty>, Status> {
        let username = request.into_inner().username;
        self.state.write().await.leave(&username).await;
        println!("{username} left via Leave RPC.");
        Ok(Response::new(Empty {}))
    }
}
