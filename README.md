# master-prompt-band

A Claude Code mod that adds a row above the message box.

It shows four rings that update as you work:

- **context**: how full the conversation's memory is
- **5h**: how much of your 5-hour usage limit is used
- **7d**: how much of your weekly usage limit is used
- **cache**: minutes left before the prompt cache goes cold

It also adds two buttons:

- **Master prompt**: type a rough idea in the box, press the button, and your text is rewritten into a clear, complete prompt for you to check and send. This makes one small model call each time.
- **Compact**: summarises a long conversation to free up memory.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install master-prompt-band --marketplace ahmedshahid382/master-prompt-band
```

Answer `y` to add the marketplace, then pick a scope (user scope makes it load in every session).

From a shell:

```
claude plugin install master-prompt-band --marketplace ahmedshahid382/master-prompt-band
```

The rings need a surface that draws images (the desktop app). In a plain terminal the figures show as text.
