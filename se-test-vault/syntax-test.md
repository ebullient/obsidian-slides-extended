---
frontmatter: go
theme: beige.css
---

# One-off tests

---

# Callouts

_emphasis_ **bold** ==highlight==  ***triple***  
*emphasis*  __bold__ ~~strikethrough~~ ___triple___  
word__not_bold<!-- element class="animate__fadeIn" -->

> [!danger] Attention *for ==real==*!
> _emphasis_ **bold** ==highlight==  _**triple**_  
> *emphasis*  __bold__ ~~strikethrough~~ *__triple__*

> [!warning] Single *lines* should **work**, too

--

> [!tip] This tip has a custom Header
> This is an Tip with a custom Title
<!-- element style="width:40%"-->

> [!warning]
> This warning is aligned left
<!-- element style="width:20%;font-size:24px" align="left"-->

> [!error]
> Callouts support manipulation through annotations
<!-- element style="width:20%;font-size:24px" rotate="15"-->

<grid drag="30 30" drop="11 68" style="font-size:36px">
> [!example]
> Here is an Example for an Callout in a Slide. Callouts support dark and white backgrounds and could be sized by annotations
</grid>

<grid drag="50 100" drop="50 0" bg="white" pad="50px" style="font-size:36px">
> [!cite]
> Here is an Cite for an Callout in a Slide. Callouts support dark and white backgrounds and could be sized by annotations
</grid>

---

## Included H1

This will include everything under H1

![[included#H1]]

---

## Included H2

This will include everything under H2

![[included#H2]]

---

## Included block

This will include the contents of the blockref

![[included#^blockquote]]

---

---

## Links

[[included]] [[included|alias]]

---

## Images

<span>![[100x100.png]] ![[100x100.png]]</span>

![[100x100 (1).png]] ![[100x100 (1).png]]

---

## Slide numbers

1) abc
2) de
3) f
4) f
5) f
6) f
7) f
8) f
9) f
10) f
11) f
12) f
13) f

---

## Some edge cases

Should render as `n^2` in all 4 cases:

|`n^2`|` n^2`|`n^2 `|` n^2 `|

[PR #265](https://github.com/ebullient/obsidian-slides-extended/pull/265)

---

## Unordered List fragments

- list fragments 
+ work fine here

>[!note] Callouts
> - list fragments should also
> + work in callouts

Note: this will not work for ordered lists.

---

::: block
  
#### Header
_and_
Paragraph content
*in same block*
  
:::
  
---
  
no color
  
::: block <!-- element style="background-color: red;" -->
  
everything inside this block has red background color
  
::: block <!-- element style="background-color: blue;" -->
  
blue
  
:::
  
red
  
:::
  
no color

---