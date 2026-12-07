/**
 * Utility to convert Markdown or plain text from AI responses 
 * into a structured TiPTap JSON schema.
 */

export interface TiptapNode {
    type: string;
    attrs?: Record<string, any>;
    content?: TiptapNode[];
    text?: string;
    marks?: { type: string; attrs?: Record<string, any> }[];
}

export interface TiptapDoc {
    type: 'doc';
    content: TiptapNode[];
}

export function parseMarkdownToTiptap(text: string): TiptapDoc {
    const lines = text.split('\n');
    const nodes: TiptapNode[] = [];
    let currentList: TiptapNode | null = null;

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i].trimEnd();
        if (!line && !currentList) continue;

        // Headings
        const headingMatch = line.match(/^(#{1,6})\s+(.*)/);
        if (headingMatch) {
            currentList = null;
            nodes.push({
                type: 'heading',
                attrs: { level: headingMatch[1].length },
                content: [{ type: 'text', text: headingMatch[2] }]
            });
            continue;
        }

        // Bullet Lists
        const bulletMatch = line.match(/^[\*\-]\s+(.*)/);
        if (bulletMatch) {
            if (!currentList || currentList.type !== 'bulletList') {
                currentList = { type: 'bulletList', content: [] };
                nodes.push(currentList);
            }
            currentList.content!.push({
                type: 'listItem',
                content: [{ type: 'paragraph', content: [{ type: 'text', text: bulletMatch[1] }] }]
            });
            continue;
        }

        // Numbered Lists
        const numericMatch = line.match(/^\d+\.\s+(.*)/);
        if (numericMatch) {
            if (!currentList || currentList.type !== 'orderedList') {
                currentList = { type: 'orderedList', content: [] };
                nodes.push(currentList);
            }
            currentList.content!.push({
                type: 'listItem',
                content: [{ type: 'paragraph', content: [{ type: 'text', text: numericMatch[1] }] }]
            });
            continue;
        }

        // Code Blocks (Basic)
        if (line.startsWith('```')) {
            currentList = null;
            let codeContent = '';
            i++;
            while (i < lines.length && !lines[i].startsWith('```')) {
                codeContent += lines[i] + '\n';
                i++;
            }
            nodes.push({
                type: 'codeBlock',
                content: [{ type: 'text', text: codeContent.trimEnd() }]
            });
            continue;
        }

        // Horizontal Rule
        if (line.match(/^(\-\-\-|\*\*\*|___)$/)) {
            currentList = null;
            nodes.push({ type: 'horizontalRule' });
            continue;
        }

        // Paragraph (Default)
        if (line.trim()) {
            currentList = null;
            nodes.push({
                type: 'paragraph',
                content: [{ type: 'text', text: line.trim() }]
            });
        }
    }

    return {
        type: 'doc',
        content: nodes.length > 0 ? nodes : [{ type: 'paragraph' }]
    };
}
