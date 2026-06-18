import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import path from "path";

const PROTO_PATH = path.join(process.cwd(), "..", "proto", "chat.proto");
const GRPC_SERVER = process.env.GRPC_SERVER_URL ?? "127.0.0.1:50051";

export type ChatMessage = {
  username: string;
  message: string;
};

type ChatServiceClient = grpc.Client & {
  connectToServer: (
    request: { username: string },
  ) => grpc.ClientReadableStream<ChatMessage>;
  sendMessage: (
    request: ChatMessage,
    callback: grpc.requestCallback<Record<string, never>>,
  ) => void;
  leave: (
    request: { username: string },
    callback: grpc.requestCallback<Record<string, never>>,
  ) => void;
};

type ChatServiceConstructor = new (
  address: string,
  credentials: grpc.ChannelCredentials,
) => ChatServiceClient;

let ChatServiceCtor: ChatServiceConstructor | null = null;

async function getChatServiceConstructor(): Promise<ChatServiceConstructor> {
  if (ChatServiceCtor) {
    return ChatServiceCtor;
  }

  const packageDefinition = await protoLoader.load(PROTO_PATH, {
    keepCase: false,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true,
  });

  const protoDescriptor = grpc.loadPackageDefinition(
    packageDefinition,
  ) as unknown as {
    chat: {
      ChatService: ChatServiceConstructor;
    };
  };

  ChatServiceCtor = protoDescriptor.chat.ChatService;
  return ChatServiceCtor;
}

export async function createChatClient(): Promise<ChatServiceClient> {
  const ChatService = await getChatServiceConstructor();
  return new ChatService(GRPC_SERVER, grpc.credentials.createInsecure());
}
