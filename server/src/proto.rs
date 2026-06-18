pub mod generated {
    tonic::include_proto!("chat");
}

pub use generated::chat_service_client::ChatServiceClient;
pub use generated::chat_service_server::{ChatService, ChatServiceServer};
pub use generated::{ConnectionRequest, Empty, LeaveRequest, Message};
