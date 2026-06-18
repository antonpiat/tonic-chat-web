use clap::Parser;
use std::error::Error;
use std::net::SocketAddr;
use std::str::FromStr;
use std::sync::Arc;
use tokio::sync::RwLock;
use tonic::transport::Server;
use tonic_chat_server::grpc::GrpcChatServer;
use tonic_chat_server::state::{ChatState, SharedChatState};

#[derive(Parser, Debug)]
#[command(version, about = "Tonic gRPC chat server")]
struct Args {
    #[arg(index = 1, default_value = "50051")]
    port: String,
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn Error>> {
    let args = Args::parse();
    let address = SocketAddr::from_str(&format!("127.0.0.1:{}", args.port))?;

    let state: SharedChatState = Arc::new(RwLock::new(ChatState::new()));
    let grpc_server = GrpcChatServer::new(state);

    println!("gRPC server listening on {address}");
    Server::builder()
        .add_service(grpc_server.into_service())
        .serve(address)
        .await?;

    Ok(())
}
