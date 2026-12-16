import { expect, test } from 'vitest';
import { MarkdownProcessor } from '../src/obsidian/markdownProcessor';
import { restoreFencedCode } from '../src/obsidian/fencedCode';
import { when } from 'ts-mockito';
import { MockedObsidianUtils, obsidianUtils as utilsInstance } from './__mocks__/mockObsidianUtils';
import { prepare } from './testUtils';
import { readFileSync } from 'node:fs';

test('Basic Markdown Syntax > Headers', () => {
    const input = `# This is a heading 1
## This is a heading 2
### This is a heading 3
#### This is a heading 4
##### This is a heading 5
###### This is a heading 6`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});

test('Basic Markdown Syntax > Text style', () => {
    const input = `*This text will be italic*

_This will also be italic_ _**strong italic**_

**This text will be bold** ***strong italic***

__This will also be bold__ ___strong italic___

%%This is a Comment(Can't see it)%%

_You **can** combine them_

---

Any word wrapped with two tildes (like ~~this~~) will appear crossed out.

Any word wrapped with two equal signs (like ==this==) will appear as highlighted.`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});

test('Basic Markdown Syntax > Lists', () => {
    const input = `- Item 1
- Item 2
	- Item 2a
	- Item 2b

---

1. Item 1
1. Item 2
1. Item 3
   1. Item 3a
   1. Item 3b
`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});

test('Basic Markdown Syntax > Images', () => {
    when(MockedObsidianUtils.findMediaFile('Image.jpg')).thenCall(arg => {
        return '/documentation/Image.jpg';
    });

    when(MockedObsidianUtils.findMediaFile('/local-file-url/Users/testUser/Desktop/howToUse.png')).thenCall(arg => {
        return '/local-file-url/Users/testUser/Desktop/howToUse.png';
    });

    const input = `
Insert image with standard markdown syntax

![Image](https://picsum.photos/id/1006/500/300)

---

Insert image that lies outside of your vault

![Image](file:///Users/testUser/Desktop/howToUse.png)

---

Insert image with obsidian markdown syntax, twice

![[Image.jpg]] ![[Image.jpg]]

---

Scale image to a width of 100 px

![[Image.jpg|100]]

---

Scale image to a width of 300x100 px

![[Image.jpg|300x100]] <!-- element style="object-fit: cover" -->

`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});

test('Basic Markdown Syntax > Images with parens in filename', () => {
    when(MockedObsidianUtils.findMediaFile('image(1).jpg')).thenCall(arg => {
        return '/documentation/image(1).jpg';
    });

    when(MockedObsidianUtils.findMediaFile('image (1).jpg')).thenCall(arg => {
        return '/documentation/image (1).jpg';
    });

    when(MockedObsidianUtils.findMediaFile('image.jpg')).thenCall(arg => {
        return '/documentation/image.jpg';
    });

    const input = `
![[image(1).jpg]]

---

![[image (1).jpg]]

---

![image](image.jpg) (note)

`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});

test('Basic Markdown Syntax > Videos', () => {
    when(MockedObsidianUtils.findMediaFile('/local-file-url/Users/testUser/Desktop/video.mp4')).thenCall(arg => {
        return '/local-file-url/Users/testUser/Desktop/video.mp4';
    });

    when(MockedObsidianUtils.findMediaFile('video.mp4')).thenCall(arg => {
        return '/documentation/video.mp4';
    });

    const input = `
Insert image that lies outside of your vault

![Video](file:///Users/testUser/Desktop/video.mp4)

---

Insert image with obsidian markdown syntax

![[video.mp4]]

---

Scale image to a width of 100 px

![[video.mp4|100]]

---

Scale image to a width of 300x100 px, disable controls

![[video.mp4|300x100]] <!-- element style="object-fit: cover" controls="false" -->

`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});


test('Basic Markdown Syntax > Audio', () => {
    when(MockedObsidianUtils.findMediaFile('narration.mp3')).thenCall(arg => {
        return '/documentation/narration.mp3';
    });

    when(MockedObsidianUtils.findMediaFile('sound.ogg')).thenCall(arg => {
        return '/documentation/sound.ogg';
    });

    const input = `
Insert audio with obsidian markdown syntax

![[narration.mp3]]

---

Audio with autoplay via data attribute

![[narration.mp3]] <!-- element data-autoplay -->

---

Audio with controls disabled

![[sound.ogg]] <!-- element controls="false" -->

`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});


test('Basic Markdown Syntax > Links', () => {
    const input = `External Links

http://obsidian.md - automatic!

[Obsidian](http://obsidian.md)

---

Obsidian URI links

[Link to note](obsidian://open?path=D:%2Fpath%2Fto%2Ffile.md)

[Link to note](obsidian://open?vault=MainVault&file=MyNote.md)

---

Internal Links

This [[Internal link]] will be displayed as normal text

This [[Internal link|Link]] will use its alias for displaying

Two links on the same line (normal link, alias)
[[link_1]] [[link_2|alias]]

`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});

test('Basic Markdown Syntax > Links', () => {
    const input = `---
enableLinks: true
---

Internal Links

This [[Internal link]] will be displayed as normal text

This [[Internal link|Link]] will use its alias for displaying

`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});

test('Basic Markdown Syntax > Embeds', () => {

    when(MockedObsidianUtils.parseFile('Obsidian Notes.md', 'Link')).thenCall(arg => {
        return 'Link to Obsidian Homepage: http://obsidian.md';
    });

    when(MockedObsidianUtils.parseFile('Obsidian Notes.md', null)).thenCall(arg => {
        return `# Notes about Obsidian
A knowledge base that works on local Markdown files

# Link
Link to Obsidian Homepage: http://obsidian.md`;
    });

    const input = `![[Obsidian Notes|Title]]

---

![[Obsidian Notes#Link]]

---

![Title](Obsidian%20Notes.md)

---

![](Obsidian%20Notes.md#Link)
`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});

test('Basic Markdown Syntax > Blockquotes', () => {
    const input = `> Human beings face ever more complex and urgent problems, and their effectiveness in dealing with these problems is a matter that is critical to the stability and continued progress of society.

- Doug Engelbart, 1961
`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});

test('Basic Markdown Syntax > Inline Code', () => {
    const input = `### Text inside \`backticks\` on a line will be formatted like code.
`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});

test('Basic Markdown Syntax > Tables', () => {
    const input = `First Header | Second Header
------------ | ------------
Content from cell 1 | Content from cell 2
Content in the first column | Content in the second column
`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});

test('Basic Markdown Syntax > Footnotes', () => {
    const input = `Here's a simple footnote[^1]

[^1]: meaningful!

`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});

test('Basic Markdown Syntax > Footnotes in Tables', () => {
    const input = `| Table     | Col 1 | Col 2 | Col 3 |
    | --------- | ----- | ----- | ----- |
    | Footnotes | [^1]  | [^2]  | [^3]  |

    [^1]: fn1
    [^2]: fn2
    [^3]: fn3
`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});

test('Basic Markdown Syntax > Math', () => {
    // escape literals in javascript interpreted string
    const input = readFileSync('test/fixtures/mathjax.md', 'utf8');

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});

test('Basic Markdown Syntax > Math complicated', () => {
    // escape literals in javascript interpreted string
    const input = readFileSync('test/fixtures/mathjax-hardmode.md', 'utf8');

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});

test('Basic Markdown Syntax > Math markdown-special chars are preserved', () => {
    const input = `Inline $a~b~c$ and $a*b*c$

$$a~b~c$$

$$a*b*c$$`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = sut.process(markdown, options);

    expect(result).toContain('$a&#126;b&#126;c$');
    expect(result).toContain('$a&#42;b&#42;c$');
    expect(result).toContain('$$a&#126;b&#126;c$$');
    expect(result).toContain('$$a&#42;b&#42;c$$');
});

test('Basic Markdown Syntax > Escaped dollar sign regression', () => {
    const input = `Inline: price $\\$5 + x_1$ here.

$$\\begin{bmatrix} 2{,}600 \\text{ ft}^2 \\\\ \\$300{,}000 \\end{bmatrix}$$

Text only: costs \\$7 today.`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = sut.process(markdown, options);

    expect(result).not.toContain('ESCAPED_DOLLAR');
    expect(result).not.toContain('ESCAPEDDOLLARMARK');
    expect(result).toContain('\\$5');
    expect(result).toContain('\\$300{,}000');
    expect(result).toContain('costs \\$7 today');
});

test('Basic Markdown Syntax > Mermaid', () => {
    const input = `---
theme: beige
highlightTheme: css/vs2015.css

---

\`\`\`mermaid
sequenceDiagram
    Alice->>+John: Hello John, how are you?
    Alice->>+John: John, can you hear me?
    John-->>-Alice: Hi Alice, I can hear you!
    John-->>-Alice: I feel great!
\`\`\``;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(restoreFencedCode(sut.process(markdown, options)));
    return expect(result).toMatchSnapshot();
});

test('Basic Markdown Syntax > Callouts', () => {
    const input = `> [!tip] This tip has a custom Header
    > This is an Tip with a custom Title
    <!-- element style="width:40%"-->

    > [!warning]
    > This warning is aligned left
    <!-- element style="width:20%;font-size:24px" align="left"-->

    > [!error]
    > Callouts support manipulation through annotations
    <!-- element style="width:20%;font-size:24px" rotate="15"-->

    > [!danger] Attention *for ==real==*!
    > _emphasis_ **bold** ==highlight==
    > *emphasis*  __bold__ ~~strikethrough~~

    > [!info] Single *lines* should **work**, too

    <grid drag="30 30" drop="11 68" style="font-size:36px">
    > [!example]
    > Here is an Example for an Callout in a Slide. Callouts support dark and white backgrounds and could be sized by annotations
    </grid>

    <grid drag="50 100" drop="50 0" bg="white" pad="50px" style="font-size:36px">
    > [!cite]
    > Here is an Cite for an Callout in a Slide. Callouts support dark and white backgrounds and could be sized by annotations
    </grid>`;

    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});

test('Basic Markdown Syntax > Math spacing regression simple', () => {
    const input = `
\`n^2\`
\`n^2 \`
`;
    const { options, markdown } = prepare(input);
    const sut = new MarkdownProcessor(utilsInstance);

    const result = JSON.stringify(sut.process(markdown, options));
    return expect(result).toMatchSnapshot();
});
