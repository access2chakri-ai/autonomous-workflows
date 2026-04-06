import { INode, NodeType } from '@workflow/shared';

export class NodeRegistry {
  private nodes: Map<string, INode> = new Map();

  register(type: NodeType, node: INode): void {
    this.nodes.set(type, node);
  }

  getNode(type: string): INode | undefined {
    return this.nodes.get(type);
  }

  getAllNodes(): INode[] {
    return Array.from(this.nodes.values());
  }

  hasNode(type: string): boolean {
    return this.nodes.has(type);
  }
}
