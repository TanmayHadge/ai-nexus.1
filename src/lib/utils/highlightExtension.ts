// Custom Highlight Extension — class-based spans for persistence
// Outputs: <span class="highlight-yellow">text</span>
// Also supports custom hex colors via data-highlight-color attribute

import { Mark, mergeAttributes } from '@tiptap/core';

export interface HighlightColorOptions {
    HTMLAttributes: Record<string, unknown>;
}

declare module '@tiptap/core' {
    interface Commands<ReturnType> {
        highlightColor: {
            setHighlightColor: (colorClass: string | null) => ReturnType;
            toggleHighlightColor: (colorClass: string) => ReturnType;
            unsetHighlightColor: () => ReturnType;
        };
    }
}

export const HighlightColor = Mark.create<HighlightColorOptions>({
    name: 'highlightColor',

    addOptions() {
        return { HTMLAttributes: {} };
    },

    addAttributes() {
        return {
            colorClass: {
                default: null,
                parseHTML: (el) => {
                    // Named class (highlight-yellow etc.)
                    const match = Array.from(el.classList).find((c) =>
                        c.startsWith('highlight-')
                    );
                    if (match) return match;
                    // Custom hex color
                    return el.getAttribute('data-highlight-color') || null;
                },
                renderHTML: (attrs) => {
                    if (!attrs.colorClass) return {};
                    // Named class
                    if (attrs.colorClass.startsWith('highlight-')) {
                        return { class: attrs.colorClass };
                    }
                    // Custom color — use inline style + data attribute for parseHTML to pick up
                    return {
                        'data-highlight-color': attrs.colorClass,
                        style: `background-color: ${attrs.colorClass}`,
                    };
                },
            },
        };
    },

    parseHTML() {
        return [
            {
                tag: 'span',
                getAttrs: (el) => {
                    const element = el as HTMLElement;
                    const hasClass = Array.from(element.classList).some((c) =>
                        c.startsWith('highlight-')
                    );
                    const hasData = element.hasAttribute('data-highlight-color');
                    if (hasClass || hasData) return {};
                    return false;
                },
            },
        ];
    },

    renderHTML({ HTMLAttributes }) {
        return ['span', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0];
    },

    addCommands() {
        return {
            setHighlightColor:
                (colorClass) =>
                    ({ commands }) => {
                        if (!colorClass) return commands.unsetMark(this.name);
                        return commands.setMark(this.name, { colorClass });
                    },
            toggleHighlightColor:
                (colorClass) =>
                    ({ commands, state }) => {
                        const { from, to } = state.selection;
                        if (from === to) return false;
                        return commands.toggleMark(this.name, { colorClass });
                    },
            unsetHighlightColor:
                () =>
                    ({ commands }) =>
                        commands.unsetMark(this.name),
        };
    },
});
