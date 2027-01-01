interface TextNode {
  toString: () => string;
}

export interface ChannelVideoItem {
  id?: string;
  item_type?: string;
  title?: TextNode;
  subtitle?: TextNode;
  thumbnail?: Array<{ url: string }>;
}

export interface ChannelSection {
  title?: TextNode;
  header?: { title?: TextNode };
  contents?: unknown[];
}
