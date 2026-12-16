import numpy as np
from vischeck import load_map, visible

# a wall at x = 0, 100 wide and 100 high, made of two triangles
WALL = np.array([[[0, 0, 0], [0, 100, 0], [0, 100, 100]], [[0, 0, 0], [0, 100, 100], [0, 0, 100]]], float)


def test_a_wall_blocks():
    assert not visible([-50, 50, 60], [50, 50, 60], WALL)


def test_past_the_side_and_short_of_it():
    assert visible([-50, 150, 60], [50, 150, 60], WALL)
    assert visible([-50, 50, 60], [-10, 50, 60], WALL)


def test_a_head_over_the_wall_is_enough():
    assert visible([-50, 50, 110], [50, 50, 110], WALL)      # the chest is behind it


def test_on_a_real_map():
    mirage = load_map("de_mirage")
    assert visible([1187, -1189, -185], [1158, -764, -180], mirage)
    assert not visible([-993, 330, 371], [-1562, 610, 216], mirage)
