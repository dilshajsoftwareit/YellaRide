from app.matching.optimization import assign


def test_assignment():
    rows = [{"a": 0.9, "b": 0.8}, {"a": 0.88}, {}, {"c": 0.1}]
    assert assign(rows, [0] * 4, "greedy") == ["a", None, None, None]
    assert assign(rows, [0] * 4, "hungarian") == ["b", "a", None, None]
    assert assign([{"a": 0.8}, {"a": 0.8}], [0, 300], "hungarian") == [None, "a"]
    assert assign([{}, {}], [0, 0], "hungarian") == [None, None]
    assert assign([{"x": 0.7, "y": 0.8}], [0], "hungarian") == ["y"]
