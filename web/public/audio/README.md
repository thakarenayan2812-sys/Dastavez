# The recorded voice for farmers and witnesses

Record with `python manage.py voice`. The recordings are saved in `data/voice` and come first.
`list.json` links each sentence to its file: `{"mr": {"the exact sentence": "file name"}, "hi": {}, "en": {}}`. Sentences without a recording use the device's own voice.
