from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from ..auth import get_current_user
from ..db import get_session
from ..models import User, Wanted
from ..schemas import ListingOut, WantedIn, WantedOut
from ..services import listing_out, matches_for_wanted, user_out

router = APIRouter(prefix="/wanted", tags=["wanted"])


def _out(session: Session, w: Wanted) -> WantedOut:
    owner = session.get(User, w.user_id)
    n = len(matches_for_wanted(session, w.title, w.category, w.max_price, w.user_id))
    return WantedOut(id=w.id, title=w.title, category=w.category, max_price=w.max_price, note=w.note,
                     active=w.active, created_at=w.created_at, user=user_out(owner), match_count=n)


@router.get("", response_model=list[WantedOut])
def list_wanted(session: Session = Depends(get_session)):
    rows = session.exec(select(Wanted).where(Wanted.active == True).order_by(Wanted.id.desc())).all()  # noqa: E712
    return [_out(session, w) for w in rows]


@router.get("/mine", response_model=list[WantedOut])
def my_wanted(user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    rows = session.exec(select(Wanted).where(Wanted.user_id == user.id).order_by(Wanted.id.desc())).all()
    return [_out(session, w) for w in rows]


@router.post("", response_model=WantedOut, status_code=201)
def create_wanted(body: WantedIn, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    w = Wanted(user_id=user.id, title=body.title.strip(), category=body.category or None,
               max_price=body.max_price, note=body.note)
    session.add(w)
    session.commit()
    session.refresh(w)
    return _out(session, w)


@router.get("/{wanted_id}/matches", response_model=list[ListingOut])
def wanted_matches(wanted_id: int, session: Session = Depends(get_session)):
    w = session.get(Wanted, wanted_id)
    if w is None:
        raise HTTPException(404, "Request not found")
    cache: dict = {}
    return [listing_out(session, l, cache) for l in matches_for_wanted(session, w.title, w.category, w.max_price, w.user_id)]


@router.delete("/{wanted_id}", status_code=204)
def close_wanted(wanted_id: int, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    w = session.get(Wanted, wanted_id)
    if w is None:
        raise HTTPException(404, "Request not found")
    if w.user_id != user.id:
        raise HTTPException(403, "You can only close your own requests")
    w.active = False
    session.add(w)
    session.commit()
